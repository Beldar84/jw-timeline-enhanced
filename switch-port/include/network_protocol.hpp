#pragma once

#include "game.hpp"
#include <cstdint>
#include <string>
#include <vector>

namespace jwtl::net {

constexpr std::size_t kMaxFrame = 2048;
enum class Kind : std::uint8_t { Hello = 1, Start = 2, View = 3, Move = 4, Event = 5, Error = 6 };
struct Frame { Kind kind = Kind::Error; std::vector<std::uint8_t> data; };

class Framer {
public:
    bool feed(const std::uint8_t* data, std::size_t size);
    bool pop(Frame& frame);
    bool failed() const { return failed_; }
    bool pending() const { return !buffer_.empty(); }
private:
    std::vector<std::uint8_t> buffer_;
    bool failed_ = false;
};

std::vector<std::uint8_t> pack(Kind kind, const std::vector<std::uint8_t>& payload);
std::vector<std::uint8_t> encodeView(const NetworkView& view);
bool decodeView(const std::vector<std::uint8_t>& bytes, NetworkView& view);

struct Move { std::uint32_t revision = 0; int claimedPlayer = -1; int cardId = 0; int index = -1; };
std::vector<std::uint8_t> encodeMove(const Move& move);
bool decodeMove(const std::vector<std::uint8_t>& bytes, Move& move);

struct PublicEvent {
    std::uint32_t revision = 0;
    PlacementResult placement;
};
std::vector<std::uint8_t> encodeEvent(const PublicEvent& event);
bool decodeEvent(const std::vector<std::uint8_t>& bytes, PublicEvent& event);

class Authority {
public:
    explicit Authority(Game& game) : game_(game) {}
    std::uint32_t revision() const { return revision_; }
    PlacementResult place(int authenticatedPlayer, const Move& move);
private:
    Game& game_;
    std::uint32_t revision_ = 0;
};

} // namespace jwtl::net
