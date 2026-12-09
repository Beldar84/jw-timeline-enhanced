#pragma once
#ifdef __SWITCH__
#include "network_transport.hpp"
#include <switch.h>
#include <atomic>
#include <string>
#include <thread>
#include <vector>

namespace jwtl::net {
class LdnWireless {
public:
    enum class State { Idle, Hosting, Searching, Results, Joining, Connected, Error, Canceling };
    ~LdnWireless();
    bool host(const std::string& name);
    bool search();
    bool join(std::size_t index, const std::string& name);
    void poll(std::vector<Frame>& frames);
    void cancel();
    bool send(Kind kind, const std::vector<std::uint8_t>& data) { return tcp_.queue(kind, data); }
    State state() const { return state_; }
    bool isHost() const { return host_; }
    bool peerConnected() const { return tcp_.connected(); }
    const std::string& error() const { return error_; }
    const std::vector<std::string>& rooms() const { return roomNames_; }
private:
    bool initialize(const std::string& name);
    void release();
    void fail(const std::string& message, Result result = 0);
    LdnSecurityConfig security() const;
    LdnUserConfig user(const std::string& name) const;
    State state_ = State::Idle;
    bool host_ = false;
    bool ldnReady_ = false;
    bool socketReady_ = false;
    std::string error_;
    std::string userName_;
    TcpChannel tcp_;
    std::thread scanner_;
    std::atomic<bool> scanDone_{false};
    Result scanResult_ = 0;
    int scanCount_ = 0;
    std::vector<LdnNetworkInfo> scanBuffer_;
    std::vector<LdnNetworkInfo> rooms_;
    std::vector<std::string> roomNames_;
};
} // namespace jwtl::net
#endif
