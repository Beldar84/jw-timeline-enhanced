#include "network_protocol.hpp"
#include <algorithm>

namespace jwtl::net {
namespace {
class Writer {
public:
    void u8(std::uint8_t n) { bytes.push_back(n); }
    void u16(std::uint16_t n) { u8(n >> 8); u8(n); }
    void u32(std::uint32_t n) { u16(n >> 16); u16(n); }
    void ids(const std::vector<int>& values) {
        u16(static_cast<std::uint16_t>(values.size()));
        for (int id : values) u16(static_cast<std::uint16_t>(id));
    }
    void name(const std::string& value) {
        u8(static_cast<std::uint8_t>(value.size()));
        bytes.insert(bytes.end(), value.begin(), value.end());
    }
    std::vector<std::uint8_t> bytes;
};
class Reader {
public:
    explicit Reader(const std::vector<std::uint8_t>& bytes) : bytes_(bytes) {}
    bool u8(std::uint8_t& n) { if (at_ >= bytes_.size()) return false; n = bytes_[at_++]; return true; }
    bool u16(std::uint16_t& n) { std::uint8_t a, b; if (!u8(a) || !u8(b)) return false; n = (a << 8) | b; return true; }
    bool u32(std::uint32_t& n) { std::uint16_t a, b; if (!u16(a) || !u16(b)) return false; n = (static_cast<std::uint32_t>(a) << 16) | b; return true; }
    bool ids(std::vector<int>& out, std::size_t max) {
        std::uint16_t count;
        if (!u16(count) || count > max) return false;
        out.clear();
        for (std::size_t i = 0; i < count; ++i) { std::uint16_t n; if (!u16(n)) return false; out.push_back(n); }
        return true;
    }
    bool name(std::string& out) {
        std::uint8_t count;
        if (!u8(count) || count == 0 || count > 48 || at_ + count > bytes_.size()) return false;
        out.assign(bytes_.begin() + at_, bytes_.begin() + at_ + count);
        at_ += count;
        for (unsigned char c : out) if (c < 0x20 || c == 0x7f) return false;
        return true;
    }
    bool done() const { return at_ == bytes_.size(); }
private:
    const std::vector<std::uint8_t>& bytes_;
    std::size_t at_ = 0;
};
}

bool Framer::feed(const std::uint8_t* data, std::size_t size) {
    if (failed_ || (!data && size) || size > 2 * kMaxFrame || buffer_.size() + size > 2 * kMaxFrame) return !(failed_ = true);
    buffer_.insert(buffer_.end(), data, data + size);
    if (buffer_.size() >= 2) {
        const std::size_t length = (buffer_[0] << 8) | buffer_[1];
        if (length < 1 || length > kMaxFrame) return !(failed_ = true);
    }
    return true;
}

bool Framer::pop(Frame& frame) {
    if (failed_ || buffer_.size() < 2) return false;
    const std::size_t length = (buffer_[0] << 8) | buffer_[1];
    if (length < 1 || length > kMaxFrame) { failed_ = true; return false; }
    if (buffer_.size() < length + 2) return false;
    const std::uint8_t kind = buffer_[2];
    if (kind < 1 || kind > 6) { failed_ = true; return false; }
    frame.kind = static_cast<Kind>(kind);
    frame.data.assign(buffer_.begin() + 3, buffer_.begin() + 2 + length);
    buffer_.erase(buffer_.begin(), buffer_.begin() + 2 + length);
    return true;
}

std::vector<std::uint8_t> pack(Kind kind, const std::vector<std::uint8_t>& payload) {
    if (payload.size() + 1 > kMaxFrame) return {};
    const std::size_t length = payload.size() + 1;
    std::vector<std::uint8_t> bytes{static_cast<std::uint8_t>(length >> 8), static_cast<std::uint8_t>(length), static_cast<std::uint8_t>(kind)};
    bytes.insert(bytes.end(), payload.begin(), payload.end());
    return bytes;
}

std::vector<std::uint8_t> encodeView(const NetworkView& view) {
    Writer w;
    w.u32(view.revision);
    w.u8(view.owner); w.u8(view.current); w.u8(view.winner + 1);
    w.u16(view.drawCount); w.u8(view.handCounts[0]); w.u8(view.handCounts[1]);
    w.name(view.names[0]); w.name(view.names[1]);
    w.ids(view.ownHand); w.ids(view.timeline); w.ids(view.discard);
    return w.bytes;
}

bool decodeView(const std::vector<std::uint8_t>& bytes, NetworkView& view) {
    Reader r(bytes);
    std::uint8_t owner, current, winner, hand0, hand1;
    std::uint16_t draw;
    if (!r.u32(view.revision) || !r.u8(owner) || !r.u8(current) || !r.u8(winner)
        || !r.u16(draw) || !r.u8(hand0) || !r.u8(hand1)
        || !r.name(view.names[0]) || !r.name(view.names[1])
        || !r.ids(view.ownHand, 4) || !r.ids(view.timeline, allCards().size())
        || !r.ids(view.discard, allCards().size()) || !r.done()) return false;
    view.owner = owner; view.current = current; view.winner = static_cast<int>(winner) - 1;
    view.drawCount = draw; view.handCounts[0] = hand0; view.handCounts[1] = hand1;
    return true;
}

std::vector<std::uint8_t> encodeMove(const Move& move) {
    Writer w; w.u32(move.revision); w.u8(move.claimedPlayer); w.u16(move.cardId); w.u16(move.index); return w.bytes;
}
bool decodeMove(const std::vector<std::uint8_t>& bytes, Move& move) {
    Reader r(bytes); std::uint8_t player; std::uint16_t card, index;
    if (!r.u32(move.revision) || !r.u8(player) || !r.u16(card) || !r.u16(index) || !r.done()) return false;
    move.claimedPlayer = player; move.cardId = card; move.index = index; return true;
}

std::vector<std::uint8_t> encodeEvent(const PublicEvent& event) {
    Writer w; const auto& p = event.placement;
    w.u32(event.revision); w.u8(p.playerIndex); w.u16(p.cardId); w.u16(p.timelineIndex);
    w.u8(p.correct ? 1 : 0); w.u8(p.gameOver ? 1 : 0); w.u16(p.replacementCardId);
    return w.bytes;
}
bool decodeEvent(const std::vector<std::uint8_t>& bytes, PublicEvent& event) {
    Reader r(bytes); std::uint8_t player, correct, over; std::uint16_t card, index, replacement;
    if (!r.u32(event.revision) || !r.u8(player) || !r.u16(card) || !r.u16(index)
        || !r.u8(correct) || !r.u8(over) || !r.u16(replacement) || !r.done()
        || player > 1 || correct > 1 || over > 1 || !findCard(card)
        || (replacement && !findCard(replacement)) || index > allCards().size()) return false;
    auto& p = event.placement;
    p.valid = true; p.playerIndex = player; p.cardId = card; p.timelineIndex = index;
    p.correct = correct; p.gameOver = over; p.replacementCardId = replacement;
    return true;
}

PlacementResult Authority::place(int authenticatedPlayer, const Move& move) {
    if (authenticatedPlayer < 0 || authenticatedPlayer > 1
        || move.claimedPlayer != authenticatedPlayer || move.revision != revision_
        || game_.players().size() != 2 || game_.isGameOver()
        || game_.currentPlayerIndex() != authenticatedPlayer
        || move.index < 0 || move.index > static_cast<int>(game_.timeline().size())
        || std::find(game_.players()[authenticatedPlayer].hand.begin(),
                     game_.players()[authenticatedPlayer].hand.end(), move.cardId)
            == game_.players()[authenticatedPlayer].hand.end()) return {};
    PlacementResult result = game_.placeCard(move.cardId, move.index);
    if (result.valid) ++revision_;
    return result;
}
} // namespace jwtl::net
