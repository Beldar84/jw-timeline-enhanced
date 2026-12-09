#include "network_transport.hpp"
#include <arpa/inet.h>
#include <cerrno>
#include <cstring>
#include <fcntl.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <sys/select.h>
#include <unistd.h>

namespace jwtl::net {
namespace {
bool again() { return errno == EAGAIN || errno == EWOULDBLOCK || errno == EINTR; }
}

TcpChannel::~TcpChannel() { close(); }
bool TcpChannel::setNonblocking(int fd) {
    const int flags = fcntl(fd, F_GETFL, 0);
    return flags >= 0 && fcntl(fd, F_SETFL, flags | O_NONBLOCK) == 0;
}
void TcpChannel::close() {
    if (socket_ >= 0) { ::close(socket_); socket_ = -1; }
    if (listener_ >= 0) { ::close(listener_); listener_ = -1; }
    connecting_ = false;
    pending_.clear(); sendOffset_ = 0;
    framer_ = Framer{};
    partialActive_ = false;
}
bool TcpChannel::listenOn(std::uint32_t networkAddress, std::uint16_t port) {
    close(); failed_ = false;
    listener_ = ::socket(AF_INET, SOCK_STREAM, 0);
    if (listener_ < 0) { failed_ = true; return false; }
    int yes = 1;
    setsockopt(listener_, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof(yes));
    sockaddr_in addr{}; addr.sin_family = AF_INET; addr.sin_addr.s_addr = networkAddress; addr.sin_port = htons(port);
    if (!setNonblocking(listener_) || ::bind(listener_, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0
        || ::listen(listener_, 1) != 0) { failed_ = true; close(); return false; }
    return true;
}
bool TcpChannel::connectTo(std::uint32_t networkAddress, std::uint16_t port) {
    close(); failed_ = false;
    socket_ = ::socket(AF_INET, SOCK_STREAM, 0);
    if (socket_ < 0 || !setNonblocking(socket_)) { failed_ = true; close(); return false; }
#ifdef SO_NOSIGPIPE
    int noSignal = 1;
    setsockopt(socket_, SOL_SOCKET, SO_NOSIGPIPE, &noSignal, sizeof(noSignal));
#endif
    sockaddr_in addr{}; addr.sin_family = AF_INET; addr.sin_addr.s_addr = networkAddress; addr.sin_port = htons(port);
    const int result = ::connect(socket_, reinterpret_cast<sockaddr*>(&addr), sizeof(addr));
    if (result != 0 && errno != EINPROGRESS) { failed_ = true; close(); return false; }
    connecting_ = result != 0;
    return true;
}
bool TcpChannel::queue(Kind kind, const std::vector<std::uint8_t>& payload) {
    auto bytes = pack(kind, payload);
    std::size_t queued = 0;
    for (const auto& item : pending_) queued += item.size();
    if (socket_ < 0 || bytes.empty() || queued + bytes.size() > 8192) { failed_ = true; return false; }
    pending_.push_back(std::move(bytes));
    return true;
}
void TcpChannel::poll(std::vector<Frame>& received) {
    if (failed_) return;
    if (listener_ >= 0 && socket_ < 0) {
        socket_ = ::accept(listener_, nullptr, nullptr);
        if (socket_ < 0) { if (!again()) failed_ = true; }
        else if (!setNonblocking(socket_)) failed_ = true;
#ifdef SO_NOSIGPIPE
        else { int noSignal = 1; setsockopt(socket_, SOL_SOCKET, SO_NOSIGPIPE, &noSignal, sizeof(noSignal)); }
#endif
    }
    if (socket_ < 0 || failed_) return;
    if (connecting_) {
        fd_set writes; FD_ZERO(&writes); FD_SET(socket_, &writes);
        timeval zero{};
        const int ready = select(socket_ + 1, nullptr, &writes, nullptr, &zero);
        if (ready < 0) { if (!again()) failed_ = true; return; }
        if (ready == 0) return;
        int error = 0; socklen_t size = sizeof(error);
        if (getsockopt(socket_, SOL_SOCKET, SO_ERROR, &error, &size) != 0 || error != 0) { failed_ = true; return; }
        connecting_ = false;
    }
    while (!pending_.empty()) {
        const auto& front = pending_.front();
        const ssize_t sent = ::send(socket_, front.data() + sendOffset_, front.size() - sendOffset_,
#ifdef MSG_NOSIGNAL
            MSG_NOSIGNAL
#else
            0
#endif
        );
        if (sent < 0) { if (!again()) failed_ = true; break; }
        if (sent == 0) break;
        sendOffset_ += static_cast<std::size_t>(sent);
        if (sendOffset_ == front.size()) { pending_.pop_front(); sendOffset_ = 0; }
    }
    std::uint8_t bytes[1024];
    for (int reads = 0; reads < 8 && !failed_; ++reads) {
        const ssize_t count = ::recv(socket_, bytes, sizeof(bytes), 0);
        if (count < 0) { if (!again()) failed_ = true; break; }
        if (count == 0) { failed_ = true; break; }
        if (!framer_.feed(bytes, static_cast<std::size_t>(count))) { failed_ = true; break; }
        Frame frame;
        while (framer_.pop(frame)) received.push_back(std::move(frame));
        if (framer_.failed()) failed_ = true;
    }
    if (framer_.pending()) {
        const auto now = std::chrono::steady_clock::now();
        if (!partialActive_) { partialActive_ = true; partialSince_ = now; }
        else if (now - partialSince_ > std::chrono::seconds(10)) failed_ = true;
    } else partialActive_ = false;
    if (failed_) close();
}
} // namespace jwtl::net
