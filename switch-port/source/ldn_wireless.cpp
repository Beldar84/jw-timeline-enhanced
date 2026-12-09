#ifdef __SWITCH__
#include "ldn_wireless.hpp"
#include <arpa/inet.h>
#include <cstring>
#include <cstdio>

namespace jwtl::net {
namespace {
constexpr std::uint16_t kPort = 46273;
constexpr std::uint16_t kScene = 0x4a57;
constexpr char kAdvert[] = "JW-TIMELINE-LDN-V1";
constexpr char kPassphrase[] = "JW-Timeline-local-v1";
}

LdnWireless::~LdnWireless() { cancel(); if (scanner_.joinable()) scanner_.join(); release(); }
LdnSecurityConfig LdnWireless::security() const {
    LdnSecurityConfig config{};
    config.security_mode = LdnSecurityMode_Product;
    config.passphrase_size = sizeof(kPassphrase) - 1;
    std::memcpy(config.passphrase, kPassphrase, config.passphrase_size);
    return config;
}
LdnUserConfig LdnWireless::user(const std::string& name) const {
    LdnUserConfig config{};
    std::strncpy(config.user_name, name.c_str(), sizeof(config.user_name) - 1);
    return config;
}
bool LdnWireless::initialize(const std::string& name) {
    cancel();
    if (state_ == State::Canceling) return false;
    error_.clear(); host_ = false; userName_ = name;
    Result result = ldnInitialize(LdnServiceType_User);
    if (R_FAILED(result)) { fail("LDN no disponible en esta consola", result); return false; }
    ldnReady_ = true;
    result = socketInitializeDefault();
    if (R_FAILED(result)) { fail("Sockets locales no disponibles", result); release(); return false; }
    socketReady_ = true;
    return true;
}
void LdnWireless::fail(const std::string& message, Result result) {
    char detail[24]{};
    std::snprintf(detail, sizeof(detail), " (0x%08X)", static_cast<unsigned>(result));
    error_ = message + (result ? detail : "");
    state_ = State::Error;
}
void LdnWireless::release() {
    tcp_.close();
    if (socketReady_) { socketExit(); socketReady_ = false; }
    if (ldnReady_) {
        LdnState state{};
        if (R_SUCCEEDED(ldnGetState(&state))) {
            if (state == LdnState_AccessPointCreated) {
                ldnDestroyNetwork();
                ldnCloseAccessPoint();
            } else if (state == LdnState_AccessPoint) ldnCloseAccessPoint();
            else if (state == LdnState_StationConnected) {
                ldnDisconnect();
                ldnCloseStation();
            } else if (state == LdnState_Station) ldnCloseStation();
        }
        ldnExit(); ldnReady_ = false;
    }
}
void LdnWireless::cancel() {
    if (scanner_.joinable() && !scanDone_.load()) { state_ = State::Canceling; return; }
    if (scanner_.joinable()) scanner_.join();
    release();
    rooms_.clear(); roomNames_.clear();
    state_ = State::Idle;
}
bool LdnWireless::host(const std::string& name) {
    if (!initialize(name)) return false;
    Result result = ldnOpenAccessPoint();
    if (R_FAILED(result)) { fail("No se puede abrir el punto directo", result); release(); return false; }
    const auto sec = security(); const auto usr = user(name);
    LdnNetworkConfig config{};
    config.intent_id.local_communication_id = -1; // NACP-provided, never an arbitrary title ID.
    config.intent_id.scene_id = kScene;
    config.node_count_max = 2;
    config.local_communication_version = 1;
    result = ldnCreateNetwork(&sec, &usr, &config);
    if (R_FAILED(result)) { fail("No se pudo crear sala directa", result); release(); return false; }
    result = ldnSetAdvertiseData(kAdvert, sizeof(kAdvert) - 1);
    if (R_FAILED(result)) { fail("No se pudo anunciar la sala", result); release(); return false; }
    LdnIpv4Address address{}; LdnSubnetMask mask{};
    result = ldnGetIpv4Address(&address, &mask);
    if (R_FAILED(result) || address.addr == 0) {
        fail("LDN no asignó una dirección local", result); release(); return false;
    }
    if (!tcp_.listenOn(htonl(address.addr), kPort)) {
        fail("No se pudo escuchar en la red directa"); release(); return false;
    }
    host_ = true; state_ = State::Hosting;
    return true;
}
bool LdnWireless::search() {
    if (!initialize("Buscando")) return false;
    const Result result = ldnOpenStation();
    if (R_FAILED(result)) { fail("No se puede buscar por LDN", result); release(); return false; }
    scanBuffer_.resize(24); scanDone_ = false; scanCount_ = 0; scanResult_ = 0;
    state_ = State::Searching;
    scanner_ = std::thread([this]() {
        LdnScanFilter filter{};
        filter.flags = LdnScanFilterFlag_SceneId;
        filter.network_id.intent_id.scene_id = kScene;
        scanResult_ = ldnScan(0, &filter, scanBuffer_.data(), static_cast<int>(scanBuffer_.size()), &scanCount_);
        scanDone_.store(true);
    });
    return true;
}
bool LdnWireless::join(std::size_t index, const std::string& name) {
    if (state_ != State::Results || index >= rooms_.size()) return false;
    state_ = State::Joining;
    const auto sec = security(); const auto usr = user(name);
    const Result result = ldnConnect(&sec, &usr, 1, 0, &rooms_[index]);
    if (R_FAILED(result)) { fail("No se pudo unir a la sala", result); release(); return false; }
    // libnx LDN IPv4 is host-endian; sockaddr_in requires network-endian.
    const std::uint32_t hostAddress = htonl(rooms_[index].nodes[0].ip_addr.addr);
    if (!tcp_.connectTo(hostAddress, kPort)) { fail("No se pudo abrir conexión con anfitrión"); release(); return false; }
    host_ = false; userName_ = name;
    return true;
}
void LdnWireless::poll(std::vector<Frame>& frames) {
    if ((state_ == State::Searching || state_ == State::Canceling) && scanDone_.load()) {
        scanner_.join();
        if (state_ == State::Canceling) { cancel(); return; }
        if (R_FAILED(scanResult_)) { fail("Falló la búsqueda inalámbrica", scanResult_); release(); return; }
        rooms_.clear(); roomNames_.clear();
        for (int i = 0; i < scanCount_ && i < static_cast<int>(scanBuffer_.size()); ++i) {
            const auto& room = scanBuffer_[i];
            if (room.network_id.intent_id.scene_id != kScene
                || room.advertise_data_size != sizeof(kAdvert) - 1
                || std::memcmp(room.advertise_data, kAdvert, sizeof(kAdvert) - 1) != 0
                || room.node_count < 1 || room.node_count_max != 2) continue;
            rooms_.push_back(room);
            std::size_t nameLength = 0;
            while (nameLength < sizeof(room.nodes[0].user_name)
                && room.nodes[0].user_name[nameLength] != '\0') ++nameLength;
            roomNames_.emplace_back(room.nodes[0].user_name, nameLength);
        }
        state_ = State::Results;
    }
    if (state_ == State::Hosting || state_ == State::Joining || state_ == State::Connected) {
        tcp_.poll(frames);
        if (tcp_.failed()) { fail("La conexión se ha perdido"); release(); return; }
        if (tcp_.connected()) state_ = State::Connected;
        LdnState ldnState{};
        const Result result = ldnGetState(&ldnState);
        if (R_FAILED(result) || ldnState == LdnState_Error
            || (host_ && ldnState != LdnState_AccessPointCreated)
            || (!host_ && ldnState != LdnState_StationConnected)) {
            fail("Se perdió la conexión inalámbrica", result);
            release();
        }
    }
}
} // namespace jwtl::net
#endif
