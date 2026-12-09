#pragma once
#include "network_protocol.hpp"
#include <cstdint>
#include <chrono>
#include <deque>
#include <vector>

namespace jwtl::net {

class TcpChannel {
public:
    ~TcpChannel();
    TcpChannel(const TcpChannel&) = delete;
    TcpChannel& operator=(const TcpChannel&) = delete;
    TcpChannel() = default;
    bool listenOn(std::uint32_t networkAddress, std::uint16_t port);
    bool connectTo(std::uint32_t networkAddress, std::uint16_t port);
    void poll(std::vector<Frame>& received);
    bool queue(Kind kind, const std::vector<std::uint8_t>& payload);
    void close();
    bool connected() const { return socket_ >= 0 && !connecting_; }
    bool failed() const { return failed_; }
    bool listening() const { return listener_ >= 0; }
private:
    bool setNonblocking(int fd);
    int listener_ = -1;
    int socket_ = -1;
    bool connecting_ = false;
    bool failed_ = false;
    Framer framer_;
    std::deque<std::vector<std::uint8_t>> pending_;
    std::size_t sendOffset_ = 0;
    bool partialActive_ = false;
    std::chrono::steady_clock::time_point partialSince_{};
};
} // namespace jwtl::net
