#include "network_protocol.hpp"
#include "network_transport.hpp"
#include <arpa/inet.h>
#include <cassert>
#include <chrono>
#include <iostream>
#include <sys/socket.h>
#include <thread>
#include <unistd.h>

namespace {
using namespace jwtl;
using namespace jwtl::net;

void testFraming() {
    const auto first = pack(Kind::Hello, {1, 2, 3});
    const auto second = pack(Kind::Move, {4, 5});
    Framer parser; Frame frame;
    assert(parser.feed(first.data(), 1));
    assert(!parser.pop(frame));
    assert(parser.feed(first.data() + 1, 2));
    assert(!parser.pop(frame));
    std::vector<std::uint8_t> together(first.begin() + 3, first.end());
    together.insert(together.end(), second.begin(), second.end());
    assert(parser.feed(together.data(), together.size()));
    assert(parser.pop(frame) && frame.kind == Kind::Hello && frame.data == std::vector<std::uint8_t>({1, 2, 3}));
    assert(parser.pop(frame) && frame.kind == Kind::Move && frame.data == std::vector<std::uint8_t>({4, 5}));
    assert(!parser.pop(frame));
    Framer oversized;
    const std::uint8_t bad[]{0xff, 0xff};
    assert(!oversized.feed(bad, sizeof(bad)) && oversized.failed());
    Framer unknown;
    const std::uint8_t type[]{0, 1, 99};
    assert(unknown.feed(type, sizeof(type)));
    assert(!unknown.pop(frame) && unknown.failed());
    assert(pack(Kind::View, std::vector<std::uint8_t>(kMaxFrame)).empty());
}

void testAuthorityAndPrivacy() {
    Game host;
    assert(host.start(GameMode::Local, "complete", 2, AIDifficulty::Normal, 91));
    host.setPlayerName(0, "Anfitrion"); host.setPlayerName(1, "Invitado");
    const int rivalSecret = host.players()[0].hand[0];
    const int drawSecret = host.drawPile().back();
    auto view = host.viewForPlayer(1, 0);
    auto encoded = encodeView(view);
    NetworkView decoded;
    assert(decodeView(encoded, decoded));
    Game guest;
    assert(guest.applyNetworkView(decoded));
    assert(guest.players()[1].hand == host.players()[1].hand);
    assert(guest.players()[0].hand.empty());
    assert(guest.drawPile().empty());
    assert(std::find(decoded.ownHand.begin(), decoded.ownHand.end(), rivalSecret) == decoded.ownHand.end());
    assert(std::find(decoded.ownHand.begin(), decoded.ownHand.end(), drawSecret) == decoded.ownHand.end());
    auto invalid = decoded;
    ++invalid.drawCount;
    assert(!guest.applyNetworkView(invalid));
    invalid = decoded; invalid.timeline.push_back(invalid.timeline[0]);
    assert(!guest.applyNetworkView(invalid));
    invalid = decoded; invalid.winner = 1;
    assert(!guest.applyNetworkView(invalid));
    invalid = decoded; invalid.ownHand[0] = 9999;
    assert(!guest.applyNetworkView(invalid));
    invalid = decoded; invalid.names[0].clear();
    assert(!guest.applyNetworkView(invalid));
    assert(guest.players()[1].hand == host.players()[1].hand); // rejected views leave prior state intact
    Authority auth(host);
    Move own{0, 0, host.players()[0].hand[0], 0};
    assert(!auth.place(1, own).valid); // guest cannot claim host identity
    assert(!auth.place(0, {0, 0, host.players()[1].hand[0], 0}).valid);
    assert(!auth.place(1, {0, 1, host.players()[1].hand[0], 0}).valid); // out of turn
    assert(!auth.place(0, {0, 0, own.cardId, 999}).valid);
    assert(auth.place(0, own).valid);
    assert(auth.revision() == 1);
    assert(!auth.place(0, own).valid); // stale replay and wrong turn
    Move guestMove{1, 1, host.players()[1].hand[0], 0};
    assert(!auth.place(1, {0, 1, guestMove.cardId, 0}).valid);
    assert(auth.place(1, guestMove).valid);
    assert(auth.revision() == 2);
    assert(!auth.place(1, guestMove).valid);
    Game penalty;
    assert(penalty.start(GameMode::Local, "complete", 2, AIDifficulty::Normal, 7));
    int wrongCard = 0, wrongIndex = 0;
    for (int id : penalty.players()[0].hand) {
        for (int index = 0; index <= static_cast<int>(penalty.timeline().size()); ++index) {
            if (!Game::canPlaceCard(id, penalty.timeline(), index)) { wrongCard = id; wrongIndex = index; break; }
        }
        if (wrongCard) break;
    }
    assert(wrongCard);
    const auto penaltyResult = penalty.placeCard(wrongCard, wrongIndex);
    assert(penaltyResult.valid && !penaltyResult.correct && penaltyResult.replacementCardId);
    PublicEvent rivalEvent{1, penaltyResult};
    rivalEvent.placement.replacementCardId = 0;
    PublicEvent parsedEvent;
    assert(decodeEvent(encodeEvent(rivalEvent), parsedEvent));
    assert(parsedEvent.placement.replacementCardId == 0);
    auto ownerView = penalty.viewForPlayer(1, 1);
    assert(std::find(ownerView.ownHand.begin(), ownerView.ownHand.end(), penaltyResult.replacementCardId)
        == ownerView.ownHand.end());
    Move parsed;
    assert(decodeMove(encodeMove(guestMove), parsed));
    assert(parsed.revision == guestMove.revision && parsed.cardId == guestMove.cardId);
    auto malformed = encodeMove(guestMove); malformed.pop_back();
    assert(!decodeMove(malformed, parsed));
}

void testSocketLoopback() {
    TcpChannel host, guest;
    std::uint16_t port = 46350;
    while (port < 46400 && !host.listenOn(htonl(INADDR_LOOPBACK), port)) ++port;
    assert(port < 46400);
    assert(guest.connectTo(htonl(INADDR_LOOPBACK), port));
    std::vector<Frame> received;
    for (int i = 0; i < 1000 && !(host.connected() && guest.connected()); ++i) {
        host.poll(received); guest.poll(received);
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    assert(host.connected() && guest.connected());
    assert(guest.queue(Kind::Hello, {'J', 'W'}));
    assert(guest.queue(Kind::Move, encodeMove({0, 1, 10, 0})));
    for (int i = 0; i < 1000 && received.size() < 2; ++i) {
        guest.poll(received); host.poll(received);
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    assert(received.size() == 2 && received[0].kind == Kind::Hello && received[1].kind == Kind::Move);
    guest.close();
    for (int i = 0; i < 1000 && !host.failed(); ++i) {
        host.poll(received);
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    assert(host.failed());
    // A fresh session must not retain buffered bytes or previous parser failure.
    assert(host.listenOn(htonl(INADDR_LOOPBACK), port));
    assert(guest.connectTo(htonl(INADDR_LOOPBACK), port));
    received.clear();
    for (int i = 0; i < 1000 && !(host.connected() && guest.connected()); ++i) {
        host.poll(received); guest.poll(received);
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    assert(host.connected() && guest.connected());
    assert(host.queue(Kind::Error, {}));
    for (int i = 0; i < 1000 && received.empty(); ++i) {
        host.poll(received); guest.poll(received);
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    assert(received.size() == 1 && received[0].kind == Kind::Error);
    host.close();
    assert(guest.queue(Kind::Hello, {'x'}));
    guest.poll(received); // must not terminate process on peer close
}

void testRawSocketFrames() {
    TcpChannel channel;
    std::uint16_t port = 46401;
    while (port < 46450 && !channel.listenOn(htonl(INADDR_LOOPBACK), port)) ++port;
    assert(port < 46450);
    const int raw = ::socket(AF_INET, SOCK_STREAM, 0);
    assert(raw >= 0);
    sockaddr_in addr{}; addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK); addr.sin_port = htons(port);
    assert(::connect(raw, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) == 0);
    std::vector<Frame> received;
    for (int i = 0; i < 1000 && !channel.connected(); ++i) channel.poll(received);
    assert(channel.connected());
    const auto one = pack(Kind::Hello, {'a'});
    const auto two = pack(Kind::Hello, {'b'});
    assert(::send(raw, one.data(), 1, 0) == 1);
    channel.poll(received);
    assert(received.empty());
    std::vector<std::uint8_t> rest(one.begin() + 1, one.end());
    rest.insert(rest.end(), two.begin(), two.end());
    assert(::send(raw, rest.data(), rest.size(), 0) == static_cast<ssize_t>(rest.size()));
    for (int i = 0; i < 1000 && received.size() < 2; ++i) channel.poll(received);
    assert(received.size() == 2 && received[0].data[0] == 'a' && received[1].data[0] == 'b');
    const std::uint8_t oversize[]{0xff, 0xff};
    assert(::send(raw, oversize, sizeof(oversize), 0) == sizeof(oversize));
    for (int i = 0; i < 1000 && !channel.failed(); ++i) channel.poll(received);
    assert(channel.failed());
    ::close(raw);
    assert(channel.listenOn(htonl(INADDR_LOOPBACK), port));
    const int raw2 = ::socket(AF_INET, SOCK_STREAM, 0);
    assert(raw2 >= 0);
    assert(::connect(raw2, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) == 0);
    for (int i = 0; i < 1000 && !channel.connected(); ++i) channel.poll(received);
    assert(channel.connected());
    const std::uint8_t invalidType[]{0, 1, 99};
    assert(::send(raw2, invalidType, sizeof(invalidType), 0) == sizeof(invalidType));
    for (int i = 0; i < 1000 && !channel.failed(); ++i) channel.poll(received);
    assert(channel.failed());
    ::close(raw2);
}
}

int main() {
    testFraming(); testAuthorityAndPrivacy(); testSocketLoopback(); testRawSocketFrames();
    std::cout << "JW Timeline network tests: OK\n";
}
