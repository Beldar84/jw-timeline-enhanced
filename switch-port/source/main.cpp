#include "card_data.hpp"
#include "game.hpp"
#include "persistence.hpp"
#include "ui_state.hpp"
#include "ldn_wireless.hpp"

#include <SDL.h>
#include <SDL_image.h>
#include <SDL_ttf.h>
#include <switch.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <ctime>
#include <map>
#include <memory>
#include <string>
#include <sys/stat.h>
#include <unordered_map>
#include <utility>
#include <vector>

namespace {

constexpr int kScreenWidth = 1280;
constexpr int kScreenHeight = 720;
constexpr const char* kBodyFontPath = "romfs:/switch/EBGaramond.ttf";
constexpr const char* kItalicFontPath = "romfs:/switch/EBGaramond-Italic.ttf";
constexpr const char* kDisplayFontPath = "romfs:/switch/Cinzel.ttf";
constexpr const char* kSaveDirectory = "sdmc:/switch/JW-Timeline";
constexpr const char* kGameSavePath = "sdmc:/switch/JW-Timeline/game.sav";
constexpr const char* kStatsSavePath = "sdmc:/switch/JW-Timeline/stats.sav";
constexpr const char* kSettingsSavePath = "sdmc:/switch/JW-Timeline/settings.sav";
constexpr double kPi = 3.14159265358979323846;

constexpr SDL_Color kBackground{23, 16, 8, 255};
constexpr SDL_Color kPanel{31, 22, 13, 245};
constexpr SDL_Color kPanelLight{242, 232, 213, 255};
constexpr SDL_Color kParchmentBottom{227, 213, 184, 255};
constexpr SDL_Color kInk{43, 32, 19, 255};
constexpr SDL_Color kGold{201, 162, 39, 255};
constexpr SDL_Color kGoldBright{229, 201, 106, 255};
constexpr SDL_Color kGoldSoft{168, 133, 60, 255};
constexpr SDL_Color kCream{242, 232, 213, 255};
constexpr SDL_Color kMuted{201, 184, 145, 255};
constexpr SDL_Color kGreen{71, 178, 113, 255};
constexpr SDL_Color kRed{210, 76, 73, 255};
constexpr SDL_Color kBlack{0, 0, 0, 255};

enum class FontFace {
    Body = 0,
    Italic = 1,
    Display = 2,
};

enum class Screen {
    Menu,
    Decks,
    Setup,
    Game,
    PassTurn,
    Pause,
    Stats,
    Settings,
    GameOver,
    Wireless,
};

enum class MenuAction {
    Continue,
    Ai,
    Local,
    Wireless,
    Study,
    Stats,
    Tutorial,
    Settings,
    Exit,
};

enum class InspectionArea {
    None,
    Hand,
    Timeline,
    Discard,
};

enum class HitKind {
    Menu,
    Deck,
    SetupName,
    SetupDifficulty,
    SetupCountMinus,
    SetupCountPlus,
    SetupStart,
    HandCard,
    TimelineCard,
    DiscardCard,
    TimelineSlot,
    PauseButton,
    PauseItem,
    SettingsItem,
    GameOverItem,
    Back,
    WirelessItem,
};

struct MenuEntry {
    std::string label;
    MenuAction action;
};

struct HitTarget {
    SDL_Rect rect{};
    HitKind kind = HitKind::Back;
    int value = 0;
};

struct TextureInfo {
    SDL_Texture* texture = nullptr;
    int width = 0;
    int height = 0;
    std::uint64_t lastUse = 0;
};

struct CardFlight {
    int cardId = 0;
    SDL_Rect from{};
    SDL_Rect to{};
    std::uint32_t beginsAt = 0;
    std::uint32_t duration = 330;
    bool faceDown = false;
};

struct CardHighlight {
    int cardId = 0;
    bool pending = true;
    bool started = false;
    std::uint32_t elapsed = 0;
};

SDL_Rect zoomPreviousRect() { return SDL_Rect{275, 570, 72, 46}; }
SDL_Rect zoomNextRect() { return SDL_Rect{933, 570, 72, 46}; }

SDL_Rect handCardRect(int handCount, int index, bool selected) {
    constexpr int handWidth = 148;
    constexpr int handHeight = 224;
    const int handStep = handCount <= 4 ? 116 : std::max(84, 620 / std::max(1, handCount - 1));
    const int totalHandWidth = handCount == 0 ? 0 : handWidth + std::max(0, handCount - 1) * handStep;
    const int handStartX = (kScreenWidth - totalHandWidth) / 2;
    constexpr int handBottom = 657;
    if (selected) {
        constexpr int selectedWidth = 176;
        constexpr int selectedHeight = 266;
        const int centerX = handStartX + index * handStep + handWidth / 2;
        return SDL_Rect{centerX - selectedWidth / 2, handBottom - selectedHeight, selectedWidth, selectedHeight};
    }
    const double offset = index - (handCount - 1) * 0.5;
    const int yOffset = static_cast<int>(std::round(std::abs(offset) * 8.0));
    return SDL_Rect{handStartX + index * handStep, handBottom - handHeight + yOffset, handWidth, handHeight};
}

SDL_Rect timelineCardRect(int timelineSize, int timelineIndex, int center) {
    constexpr int maxVisible = 5;
    constexpr int cardWidth = 132;
    constexpr int cardHeight = 200;
    constexpr int slotWidth = 54;
    constexpr int timelineY = 104;
    const int safeCenter = timelineSize == 0 ? 0 : std::max(0, std::min(timelineSize - 1, center));
    const int maximumFirst = std::max(0, timelineSize - maxVisible);
    const int first = std::max(0, std::min(maximumFirst, safeCenter - maxVisible / 2));
    const int last = std::min(timelineSize, first + maxVisible);
    const int visibleCards = last - first;
    const int totalWidth = visibleCards * cardWidth + (visibleCards + 1) * slotWidth;
    const int startX = (kScreenWidth - totalWidth) / 2;
    if (timelineIndex < first || timelineIndex >= last) return SDL_Rect{574, timelineY, cardWidth, cardHeight};
    return SDL_Rect{startX + slotWidth + (timelineIndex - first) * (slotWidth + cardWidth),
        timelineY, cardWidth, cardHeight};
}

SDL_Rect timelineSlotRect(int timelineSize, int timelineIndex, int center) {
    constexpr int maxVisible = 5;
    constexpr int cardWidth = 132;
    constexpr int slotWidth = 54;
    constexpr int timelineY = 104;
    const int safeCenter = timelineSize == 0 ? 0 : std::max(0, std::min(timelineSize - 1, center));
    const int maximumFirst = std::max(0, timelineSize - maxVisible);
    const int first = std::max(0, std::min(maximumFirst, safeCenter - maxVisible / 2));
    const int visibleCards = std::min(timelineSize, first + maxVisible) - first;
    const int totalWidth = visibleCards * cardWidth + (visibleCards + 1) * slotWidth;
    const int startX = (kScreenWidth - totalWidth) / 2;
    const int x = startX + (timelineIndex - first) * (cardWidth + slotWidth);
    return SDL_Rect{x, timelineY, slotWidth, 200};
}

bool contains(const SDL_Rect& rect, int x, int y) {
    return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

std::string formatYear(std::int64_t year) {
    if (year == -14000000000LL) {
        return "14.000 M a.e.c.";
    }
    const std::int64_t absolute = year < 0 ? -year : year;
    return std::to_string(absolute) + (year < 0 ? " a.e.c." : " e.c.");
}

std::string formatDuration(std::int64_t totalSeconds) {
    const std::int64_t minutes = totalSeconds / 60;
    const std::int64_t seconds = totalSeconds % 60;
    char buffer[32];
    std::snprintf(buffer, sizeof(buffer), "%lld:%02lld",
        static_cast<long long>(minutes),
        static_cast<long long>(seconds));
    return buffer;
}

std::string cardImagePath(int cardId, bool revealYear) {
    return "romfs:/images/cards/JW Timeline " + std::to_string(cardId)
        + (revealYear ? "rev.png" : ".png");
}

std::string shorten(const std::string& value, std::size_t maximum) {
    if (value.size() <= maximum) {
        return value;
    }
    if (maximum <= 3) {
        return value.substr(0, maximum);
    }
    return value.substr(0, maximum - 3) + "...";
}

SDL_Color blend(SDL_Color from, SDL_Color to, double amount) {
    const double clamped = std::max(0.0, std::min(1.0, amount));
    const auto channel = [clamped](Uint8 start, Uint8 end) {
        return static_cast<Uint8>(
            std::round(static_cast<double>(start)
                + (static_cast<double>(end) - static_cast<double>(start)) * clamped)
        );
    };
    return SDL_Color{
        channel(from.r, to.r),
        channel(from.g, to.g),
        channel(from.b, to.b),
        channel(from.a, to.a),
    };
}

class AudioSynth {
public:
    bool initialize() {
        SDL_AudioSpec desired{};
        desired.freq = 48000;
        desired.format = AUDIO_S16SYS;
        desired.channels = 2;
        desired.samples = 1024;
        device_ = SDL_OpenAudioDevice(nullptr, 0, &desired, &actual_, 0);
        if (device_ == 0) {
            return false;
        }
        SDL_PauseAudioDevice(device_, 0);
        return true;
    }

    void click() { tone(520.0, 45, 0.16); }
    void correct() {
        tone(660.0, 95, 0.20);
        tone(880.0, 125, 0.18);
    }
    void incorrect() { tone(180.0, 210, 0.20); }
    void setVolume(int volume) { volume_ = std::max(0, std::min(10, volume)) / 10.0; }

    void shutdown() {
        if (device_ != 0) {
            SDL_CloseAudioDevice(device_);
            device_ = 0;
        }
    }

private:
    void tone(double frequency, int milliseconds, double volume) {
        if (device_ == 0 || actual_.format != AUDIO_S16SYS || actual_.channels != 2) {
            return;
        }
        const int frames = actual_.freq * milliseconds / 1000;
        std::vector<std::int16_t> samples(static_cast<std::size_t>(frames) * 2);
        for (int frame = 0; frame < frames; ++frame) {
            const double position = static_cast<double>(frame) / static_cast<double>(frames);
            const double envelope = std::min(1.0, position * 14.0) * (1.0 - position);
            const double phase = 2.0 * kPi * frequency * frame / actual_.freq;
            const auto sample = static_cast<std::int16_t>(
                std::sin(phase) * envelope * volume * volume_ * 32767.0
            );
            samples[static_cast<std::size_t>(frame) * 2] = sample;
            samples[static_cast<std::size_t>(frame) * 2 + 1] = sample;
        }
        if (SDL_GetQueuedAudioSize(device_) > static_cast<Uint32>(actual_.freq * 4)) {
            SDL_ClearQueuedAudio(device_);
        }
        SDL_QueueAudio(device_, samples.data(), samples.size() * sizeof(std::int16_t));
    }

    SDL_AudioDeviceID device_ = 0;
    SDL_AudioSpec actual_{};
    double volume_ = 0.7;
};

class App {
public:
    bool initialize();
    void run();
    void shutdown();

private:
    TTF_Font* font(int size, FontFace face = FontFace::Body);
    TextureInfo* image(const std::string& path);
    TextureInfo* textTexture(
        const std::string& text,
        int size,
        SDL_Color color,
        int wrapWidth = 0,
        FontFace face = FontFace::Body
    );
    void clearTextCache();
    void trimImageCache();
    bool createBackgroundTexture();

    void drawBackground();
    void drawText(
        const std::string& text,
        int size,
        SDL_Color color,
        int x,
        int y,
        int align = 0,
        int wrapWidth = 0,
        FontFace face = FontFace::Body
    );
    void drawPanel(const SDL_Rect& rect, SDL_Color fill, SDL_Color border);
    void drawParchmentPanel(const SDL_Rect& rect);
    void drawCircle(
        int centerX,
        int centerY,
        int radius,
        SDL_Color color,
        bool filled = false,
        bool dashed = false
    );
    void drawGoldenAxis(int x, int y, int width);
    void drawButton(
        const SDL_Rect& rect,
        const std::string& label,
        bool selected,
        bool disabled = false
    );
    void drawParchmentButton(
        const SDL_Rect& rect,
        const std::string& label,
        bool selected,
        bool disabled = false
    );
    void drawHighlight(const SDL_Rect& rect);
    void drawImage(const std::string& path, const SDL_Rect& rect, Uint8 alpha = 255);
    void drawImageRotated(
        const std::string& path,
        const SDL_Rect& rect,
        double angle,
        Uint8 alpha = 255
    );
    void drawCard(int cardId, const SDL_Rect& rect, bool revealYear, bool selected, bool faceDown = false);
    void drawCardRotated(
        int cardId,
        const SDL_Rect& rect,
        bool revealYear,
        double angle,
        bool faceDown = false
    );
    void drawFooter(const std::string& text);

    void render();
    void renderMenu();
    void renderDecks();
    void renderSetup();
    void renderGame();
    void renderPassTurn();
    void renderPause();
    void renderStats();
    void renderSettings();
    void renderGameOver();
    void renderWireless();
    void renderFeedback();
    void renderZoom();
    void renderTutorialGuide();
    void renderCardFlights();
    void updateCardHighlights(std::uint32_t now);
    bool cardHighlighted(const std::vector<CardHighlight>& highlights, int cardId) const;
    bool cardFlightInProgress(int cardId) const;

    u64 stickNavigationButtons();
    void handleButtons(u64 down);
    void handleTouch(int x, int y);
    void activateHit(const HitTarget& hit);
    void activateMenu();
    void selectDeck();
    void activateSetup();
    void editName(int playerIndex);
    void startConfiguredGame();
    void resumeSavedGame();
    void resetGameSelection();
    void attemptPlacement();
    void processPlacement(const jwtl::PlacementResult& result, const SDL_Rect& sourceRect);
    void updateTimedState();
    void finishCompletedGame();
    void scheduleAiIfNeeded();
    void returnToMenu();
    void beginRematch();
    void saveSettings();
    void changeSetting(int direction);
    void moveZoom(int direction);
    void startTutorial();
    void exitTutorial();
    void startWirelessHost();
    void startWirelessSearch();
    void pollWireless();
    void startWirelessGame();
    void leaveWireless();
    bool networkCanPlay() const;

    std::vector<MenuEntry> menuEntries() const;
    int setupLastFocus() const;

    SDL_Window* window_ = nullptr;
    SDL_Renderer* renderer_ = nullptr;
    SDL_Texture* backgroundTexture_ = nullptr;
    std::map<int, TTF_Font*> fonts_;
    std::unordered_map<std::string, TextureInfo> images_;
    std::unordered_map<std::string, TextureInfo> texts_;
    std::uint64_t textureClock_ = 0;
    AudioSynth audio_;

    bool running_ = true;
    bool romfsReady_ = false;
    bool sdMounted_ = false;
    PadState pad_{};
    u64 stickDirection_ = 0;
    std::uint32_t stickRepeatAt_ = 0;
    int previousTouchCount_ = 0;
    std::vector<HitTarget> hits_;

    Screen screen_ = Screen::Menu;
    Screen screenBeforePause_ = Screen::Game;
    Screen settingsReturnScreen_ = Screen::Menu;
    int settingsFocus_ = 0;
    int menuIndex_ = 0;
    int deckIndex_ = 0;
    int setupFocus_ = 0;
    int setupPlayerCount_ = 2;
    int setupDifficulty_ = static_cast<int>(jwtl::AIDifficulty::Normal);
    jwtl::GameMode pendingMode_ = jwtl::GameMode::Ai;
    std::vector<std::string> setupNames_{
        "Jugador 1", "Jugador 2", "Jugador 3",
        "Jugador 4", "Jugador 5", "Jugador 6"
    };

    jwtl::Game game_;
    jwtl::net::LdnWireless wireless_;
    std::unique_ptr<jwtl::net::Authority> authority_;
    bool networkGame_ = false;
    bool networkPending_ = false;
    bool networkHelloSent_ = false;
    int networkOwner_ = 0;
    int networkDrawCount_ = 0;
    int networkHandCounts_[2]{};
    int wirelessFocus_ = 0;
    int wirelessRoomIndex_ = 0;
    std::uint32_t networkRevision_ = 0;
    std::uint32_t networkWaitSince_ = 0;
    std::string networkGuestName_;
    std::string wirelessMessage_;
    jwtl::net::PublicEvent networkEvent_{};
    bool networkEventPending_ = false;
    std::vector<jwtl::net::Frame> deferredWirelessFrames_;
    jwtl::PersistentStats stats_;
    jwtl::UserSettings settings_;
    bool settingsSaveFailed_ = false;
    bool tutorialActive_ = false;
    jwtl::ui::TutorialStep tutorialStep_ = jwtl::ui::TutorialStep::ChooseCard;
    bool tutorialWrongSlot_ = false;
    std::vector<CardFlight> cardFlights_;
    std::vector<CardHighlight> timelineHighlights_;
    std::array<std::vector<CardHighlight>, 6> handHighlights_;
    std::uint32_t highlightLastTick_ = 0;
    bool hasSavedGame_ = false;
    bool resultRecorded_ = false;
    int selectedHandIndex_ = 0;
    int selectedTimelineSlot_ = 0;
    bool selectingTimeline_ = false;
    InspectionArea inspectionArea_ = InspectionArea::None;
    int inspectionIndex_ = 0;
    int zoomCardId_ = 0;
    InspectionArea zoomOrigin_ = InspectionArea::None;
    int zoomIndex_ = 0;
    int zoomPlayerIndex_ = -1;
    bool zoomRevealYear_ = false;
    int timelineCenter_ = 0;
    std::uint32_t feedbackUntil_ = 0;
    std::uint32_t aiTurnDue_ = 0;
    jwtl::PlacementResult lastPlacement_{};
};

bool App::initialize() {
    romfsReady_ = R_SUCCEEDED(romfsInit());
    if (!romfsReady_) {
        return false;
    }

    // libnx mounts sdmc automatically before main(). Re-mounting it here can
    // fail even though the device is already available.
    sdMounted_ = fsdevGetDeviceFileSystem("sdmc") != nullptr;
    if (sdMounted_) {
        mkdir("sdmc:/switch", 0777);
        mkdir(kSaveDirectory, 0777);
        jwtl::loadStatsFile(kStatsSavePath, stats_);
        jwtl::loadSettingsFile(kSettingsSavePath, settings_);
        hasSavedGame_ = jwtl::fileExists(kGameSavePath);
    }

    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_AUDIO | SDL_INIT_TIMER) != 0) {
        return false;
    }
    if ((IMG_Init(IMG_INIT_PNG | IMG_INIT_JPG) & IMG_INIT_PNG) == 0 || TTF_Init() != 0) {
        return false;
    }

    window_ = SDL_CreateWindow(
        "JW Timeline",
        SDL_WINDOWPOS_CENTERED,
        SDL_WINDOWPOS_CENTERED,
        kScreenWidth,
        kScreenHeight,
        SDL_WINDOW_SHOWN
    );
    renderer_ = SDL_CreateRenderer(
        window_,
        -1,
        SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC
    );
    if (
        !window_
        || !renderer_
        || !font(24, FontFace::Body)
        || !font(24, FontFace::Italic)
        || !font(24, FontFace::Display)
        || !createBackgroundTexture()
    ) {
        return false;
    }
    SDL_SetRenderDrawBlendMode(renderer_, SDL_BLENDMODE_BLEND);
    audio_.initialize();
    audio_.setVolume(settings_.volume);

    padConfigureInput(1, HidNpadStyleSet_NpadStandard);
    padInitializeDefault(&pad_);
    hidInitializeTouchScreen();
    return true;
}

void App::drawHighlight(const SDL_Rect& rect) {
    SDL_SetRenderDrawColor(renderer_, kGoldBright.r, kGoldBright.g, kGoldBright.b, 255);
    SDL_Rect outer{rect.x - 5, rect.y - 5, rect.w + 10, rect.h + 10};
    SDL_Rect inner{rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4};
    SDL_RenderDrawRect(renderer_, &outer);
    SDL_RenderDrawRect(renderer_, &inner);
}

void App::run() {
    while (running_ && appletMainLoop()) {
        SDL_Event event;
        while (SDL_PollEvent(&event)) {
            if (event.type == SDL_QUIT) {
                running_ = false;
            }
        }

        padUpdate(&pad_);
        handleButtons(padGetButtonsDown(&pad_) | stickNavigationButtons());

        HidTouchScreenState touchState{};
        if (hidGetTouchScreenStates(&touchState, 1)) {
            const int currentTouchCount = touchState.count;
            if (currentTouchCount > 0 && previousTouchCount_ == 0) {
                handleTouch(touchState.touches[0].x, touchState.touches[0].y);
            }
            previousTouchCount_ = currentTouchCount;
        }

        updateTimedState();
        pollWireless();
        render();
        SDL_RenderPresent(renderer_);
    }
}

void App::shutdown() {
    if (
        sdMounted_
        && !tutorialActive_ && !networkGame_
        && (screen_ == Screen::Game || screen_ == Screen::PassTurn || screen_ == Screen::Pause)
        && !game_.isGameOver()
    ) {
        jwtl::saveGameFile(kGameSavePath, game_);
    }

    audio_.shutdown();
    for (auto& entry : texts_) {
        SDL_DestroyTexture(entry.second.texture);
    }
    texts_.clear();
    for (auto& entry : images_) {
        SDL_DestroyTexture(entry.second.texture);
    }
    images_.clear();
    for (auto& entry : fonts_) {
        TTF_CloseFont(entry.second);
    }
    fonts_.clear();
    if (backgroundTexture_) SDL_DestroyTexture(backgroundTexture_);
    if (renderer_) SDL_DestroyRenderer(renderer_);
    if (window_) SDL_DestroyWindow(window_);
    TTF_Quit();
    IMG_Quit();
    SDL_Quit();
    wireless_.cancel();
    if (romfsReady_) romfsExit();
}

TTF_Font* App::font(int size, FontFace face) {
    const int key = (static_cast<int>(face) << 16) | size;
    const auto existing = fonts_.find(key);
    if (existing != fonts_.end()) {
        return existing->second;
    }
    const char* path = kBodyFontPath;
    if (face == FontFace::Italic) path = kItalicFontPath;
    if (face == FontFace::Display) path = kDisplayFontPath;
    TTF_Font* loaded = TTF_OpenFont(path, size);
    if (loaded) {
        fonts_[key] = loaded;
    }
    return loaded;
}

TextureInfo* App::image(const std::string& path) {
    auto existing = images_.find(path);
    if (existing != images_.end()) {
        existing->second.lastUse = ++textureClock_;
        return &existing->second;
    }

    SDL_Surface* surface = IMG_Load(path.c_str());
    if (!surface) {
        return nullptr;
    }
    TextureInfo info;
    info.texture = SDL_CreateTextureFromSurface(renderer_, surface);
    info.width = surface->w;
    info.height = surface->h;
    info.lastUse = ++textureClock_;
    SDL_FreeSurface(surface);
    if (!info.texture) {
        return nullptr;
    }
    auto inserted = images_.emplace(path, info);
    trimImageCache();
    return &inserted.first->second;
}

TextureInfo* App::textTexture(
    const std::string& value,
    int size,
    SDL_Color color,
    int wrapWidth,
    FontFace face
) {
    const std::string key = value + '\x1f' + std::to_string(size) + ':'
        + std::to_string(color.r) + ':' + std::to_string(color.g) + ':'
        + std::to_string(color.b) + ':' + std::to_string(wrapWidth) + ':'
        + std::to_string(static_cast<int>(face));
    auto existing = texts_.find(key);
    if (existing != texts_.end()) {
        existing->second.lastUse = ++textureClock_;
        return &existing->second;
    }

    TTF_Font* selectedFont = font(size, face);
    if (!selectedFont) {
        return nullptr;
    }
    SDL_Surface* surface = wrapWidth > 0
        ? TTF_RenderUTF8_Blended_Wrapped(selectedFont, value.c_str(), color, wrapWidth)
        : TTF_RenderUTF8_Blended(selectedFont, value.c_str(), color);
    if (!surface) {
        return nullptr;
    }
    TextureInfo info;
    info.texture = SDL_CreateTextureFromSurface(renderer_, surface);
    info.width = surface->w;
    info.height = surface->h;
    info.lastUse = ++textureClock_;
    SDL_FreeSurface(surface);
    if (!info.texture) {
        return nullptr;
    }
    if (texts_.size() > 420) {
        clearTextCache();
    }
    auto inserted = texts_.emplace(key, info);
    return &inserted.first->second;
}

void App::clearTextCache() {
    for (auto& entry : texts_) {
        SDL_DestroyTexture(entry.second.texture);
    }
    texts_.clear();
}

void App::trimImageCache() {
    while (images_.size() > 28) {
        auto oldest = images_.end();
        for (auto iterator = images_.begin(); iterator != images_.end(); ++iterator) {
            if (oldest == images_.end() || iterator->second.lastUse < oldest->second.lastUse) {
                oldest = iterator;
            }
        }
        if (oldest == images_.end()) {
            return;
        }
        SDL_DestroyTexture(oldest->second.texture);
        images_.erase(oldest);
    }
}

bool App::createBackgroundTexture() {
    SDL_Surface* surface = SDL_CreateRGBSurfaceWithFormat(
        0,
        kScreenWidth,
        kScreenHeight,
        32,
        SDL_PIXELFORMAT_RGBA32
    );
    if (!surface) {
        return false;
    }

    const SDL_Color center{46, 33, 19, 255};
    const SDL_Color middle{28, 20, 9, 255};
    const SDL_Color edge{16, 10, 5, 255};
    auto* pixels = static_cast<Uint32*>(surface->pixels);
    const int pitch = surface->pitch / static_cast<int>(sizeof(Uint32));
    for (int y = 0; y < kScreenHeight; ++y) {
        for (int x = 0; x < kScreenWidth; ++x) {
            const double dx = (static_cast<double>(x) - kScreenWidth * 0.5)
                / (kScreenWidth * 0.80);
            const double dy = (static_cast<double>(y) - kScreenHeight * 0.15)
                / (kScreenHeight * 0.55);
            const double distance = std::min(1.0, std::sqrt(dx * dx + dy * dy));
            const SDL_Color color = distance < 0.55
                ? blend(center, middle, distance / 0.55)
                : blend(middle, edge, (distance - 0.55) / 0.45);
            pixels[y * pitch + x] = SDL_MapRGBA(
                surface->format,
                color.r,
                color.g,
                color.b,
                color.a
            );
        }
    }

    backgroundTexture_ = SDL_CreateTextureFromSurface(renderer_, surface);
    SDL_FreeSurface(surface);
    return backgroundTexture_ != nullptr;
}

void App::drawBackground() {
    if (backgroundTexture_) {
        SDL_RenderCopy(renderer_, backgroundTexture_, nullptr, nullptr);
    } else {
        SDL_SetRenderDrawColor(renderer_, kBackground.r, kBackground.g, kBackground.b, 255);
        SDL_RenderClear(renderer_);
    }

    SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 42);
    const SDL_Rect topRule{0, 0, kScreenWidth, 2};
    const SDL_Rect bottomRule{0, kScreenHeight - 2, kScreenWidth, 2};
    SDL_RenderFillRect(renderer_, &topRule);
    SDL_RenderFillRect(renderer_, &bottomRule);
}

void App::drawText(
    const std::string& value,
    int size,
    SDL_Color color,
    int x,
    int y,
    int align,
    int wrapWidth,
    FontFace face
) {
    const int effectiveSize = settings_.largeText && size <= 24 ? size + 2 : size;
    TextureInfo* texture = textTexture(value, effectiveSize, color, wrapWidth, face);
    if (!texture) {
        return;
    }
    SDL_Rect destination{x, y, texture->width, texture->height};
    if (align == 1) destination.x -= destination.w / 2;
    if (align == 2) destination.x -= destination.w;
    SDL_RenderCopy(renderer_, texture->texture, nullptr, &destination);
}

void App::drawPanel(const SDL_Rect& rect, SDL_Color fill, SDL_Color border) {
    SDL_SetRenderDrawColor(renderer_, fill.r, fill.g, fill.b, fill.a);
    SDL_RenderFillRect(renderer_, &rect);
    SDL_SetRenderDrawColor(renderer_, border.r, border.g, border.b, border.a);
    SDL_RenderDrawRect(renderer_, &rect);
}

void App::drawParchmentPanel(const SDL_Rect& rect) {
    SDL_SetRenderDrawColor(renderer_, 0, 0, 0, 72);
    const SDL_Rect shadow{rect.x + 12, rect.y + 16, rect.w, rect.h};
    SDL_RenderFillRect(renderer_, &shadow);

    for (int line = 0; line < rect.h; ++line) {
        const SDL_Color color = blend(
            kPanelLight,
            kParchmentBottom,
            static_cast<double>(line) / std::max(1, rect.h - 1)
        );
        SDL_SetRenderDrawColor(renderer_, color.r, color.g, color.b, color.a);
        SDL_RenderDrawLine(
            renderer_,
            rect.x,
            rect.y + line,
            rect.x + rect.w - 1,
            rect.y + line
        );
    }

    SDL_SetRenderDrawColor(renderer_, 120, 94, 48, 110);
    SDL_RenderDrawRect(renderer_, &rect);
    const SDL_Rect inner{rect.x + 5, rect.y + 5, rect.w - 10, rect.h - 10};
    SDL_SetRenderDrawColor(renderer_, 242, 232, 213, 235);
    SDL_RenderDrawRect(renderer_, &inner);
    const SDL_Rect innerRule{rect.x + 8, rect.y + 8, rect.w - 16, rect.h - 16};
    SDL_SetRenderDrawColor(renderer_, 120, 94, 48, 62);
    SDL_RenderDrawRect(renderer_, &innerRule);
}

void App::drawCircle(
    int centerX,
    int centerY,
    int radius,
    SDL_Color color,
    bool filled,
    bool dashed
) {
    SDL_SetRenderDrawColor(renderer_, color.r, color.g, color.b, color.a);
    if (filled) {
        for (int y = -radius; y <= radius; ++y) {
            const int halfWidth = static_cast<int>(
                std::sqrt(static_cast<double>(radius * radius - y * y))
            );
            SDL_RenderDrawLine(
                renderer_,
                centerX - halfWidth,
                centerY + y,
                centerX + halfWidth,
                centerY + y
            );
        }
        return;
    }

    constexpr int segments = 144;
    for (int segment = 0; segment < segments; ++segment) {
        if (dashed && (segment / 6) % 2 == 1) {
            continue;
        }
        const double angle = 2.0 * kPi * segment / segments;
        const int x = centerX + static_cast<int>(std::round(std::cos(angle) * radius));
        const int y = centerY + static_cast<int>(std::round(std::sin(angle) * radius));
        SDL_RenderDrawPoint(renderer_, x, y);
        SDL_RenderDrawPoint(renderer_, x + 1, y);
    }
}

void App::drawGoldenAxis(int x, int y, int width) {
    constexpr int segments = 24;
    for (int segment = 0; segment < segments; ++segment) {
        const double edgeDistance = std::min(
            static_cast<double>(segment) / (segments / 2),
            static_cast<double>(segments - segment - 1) / (segments / 2)
        );
        const Uint8 alpha = static_cast<Uint8>(35 + 120 * std::max(0.0, edgeDistance));
        SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, alpha);
        const int start = x + width * segment / segments;
        const int end = x + width * (segment + 1) / segments;
        SDL_RenderDrawLine(renderer_, start, y, end, y);
        SDL_RenderDrawLine(renderer_, start, y + 1, end, y + 1);
    }
}

void App::drawButton(
    const SDL_Rect& rect,
    const std::string& label,
    bool selected,
    bool disabled
) {
    const SDL_Color fill = selected
        ? SDL_Color{201, 162, 39, 225}
        : SDL_Color{54, 40, 25, 235};
    drawPanel(rect, fill, selected ? kCream : kGoldSoft);
    drawText(
        label,
        19,
        disabled ? kMuted : (selected ? kInk : kCream),
        rect.x + rect.w / 2,
        rect.y + (rect.h - 28) / 2,
        1,
        0,
        FontFace::Display
    );
}

void App::drawParchmentButton(
    const SDL_Rect& rect,
    const std::string& label,
    bool selected,
    bool disabled
) {
    const SDL_Color fill = selected
        ? SDL_Color{201, 162, 39, 52}
        : SDL_Color{255, 255, 255, 42};
    const SDL_Color border = selected
        ? kGoldSoft
        : SDL_Color{120, 94, 48, 88};
    drawPanel(rect, fill, border);
    if (selected) {
        SDL_SetRenderDrawColor(renderer_, kGoldSoft.r, kGoldSoft.g, kGoldSoft.b, 255);
        const SDL_Rect accent{rect.x, rect.y, 4, rect.h};
        SDL_RenderFillRect(renderer_, &accent);
    }
    drawText(
        label,
        18,
        disabled ? SDL_Color{164, 146, 111, 255} : kInk,
        rect.x + rect.w / 2,
        rect.y + (rect.h - 23) / 2,
        1,
        0,
        FontFace::Display
    );
}

void App::drawImage(const std::string& path, const SDL_Rect& rect, Uint8 alpha) {
    TextureInfo* texture = image(path);
    if (!texture) {
        return;
    }
    SDL_SetTextureAlphaMod(texture->texture, alpha);
    SDL_RenderCopy(renderer_, texture->texture, nullptr, &rect);
    SDL_SetTextureAlphaMod(texture->texture, 255);
}

void App::drawImageRotated(
    const std::string& path,
    const SDL_Rect& rect,
    double angle,
    Uint8 alpha
) {
    TextureInfo* texture = image(path);
    if (!texture) {
        return;
    }
    SDL_SetTextureAlphaMod(texture->texture, alpha);
    SDL_RenderCopyEx(renderer_, texture->texture, nullptr, &rect, angle, nullptr, SDL_FLIP_NONE);
    SDL_SetTextureAlphaMod(texture->texture, 255);
}

void App::drawCard(
    int cardId,
    const SDL_Rect& rect,
    bool revealYear,
    bool selected,
    bool faceDown
) {
    const std::string path = faceDown
        ? "romfs:/images/card-back.png"
        : cardImagePath(cardId, revealYear);
    SDL_SetRenderDrawColor(renderer_, 0, 0, 0, selected ? 135 : 82);
    const SDL_Rect shadow{rect.x + 7, rect.y + 10, rect.w, rect.h};
    SDL_RenderFillRect(renderer_, &shadow);
    drawImage(path, rect);
    SDL_SetRenderDrawColor(
        renderer_,
        selected ? kGoldBright.r : 99,
        selected ? kGoldBright.g : 78,
        selected ? kGoldBright.b : 44,
        255
    );
    SDL_RenderDrawRect(renderer_, &rect);
    if (selected) {
        const double pulse = settings_.reduceMotion
            ? 0.0
            : (std::sin(SDL_GetTicks() / 210.0) + 1.0) * 0.5;
        SDL_SetRenderDrawColor(
            renderer_,
            kGoldBright.r,
            kGoldBright.g,
            kGoldBright.b,
            static_cast<Uint8>(105 + pulse * 95)
        );
        SDL_Rect outer{rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6};
        SDL_RenderDrawRect(renderer_, &outer);
        SDL_Rect glow{rect.x - 7, rect.y - 7, rect.w + 14, rect.h + 14};
        SDL_RenderDrawRect(renderer_, &glow);
    }
}

void App::drawCardRotated(
    int cardId,
    const SDL_Rect& rect,
    bool revealYear,
    double angle,
    bool faceDown
) {
    const std::string path = faceDown
        ? "romfs:/images/card-back.png"
        : cardImagePath(cardId, revealYear);
    drawImageRotated(path, rect, angle);
}

void App::drawFooter(const std::string& value) {
    SDL_SetRenderDrawColor(renderer_, 4, 3, 2, 205);
    const SDL_Rect footer{0, 684, kScreenWidth, 36};
    SDL_RenderFillRect(renderer_, &footer);
    SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 55);
    SDL_RenderDrawLine(renderer_, 0, 684, kScreenWidth, 684);
    drawText(value, 16, kMuted, kScreenWidth / 2, 690, 1);
}

void App::render() {
    hits_.clear();
    drawBackground();
    switch (screen_) {
        case Screen::Menu: renderMenu(); break;
        case Screen::Decks: renderDecks(); break;
        case Screen::Setup: renderSetup(); break;
        case Screen::Game: renderGame(); break;
        case Screen::PassTurn: renderPassTurn(); break;
        case Screen::Pause: renderPause(); break;
        case Screen::Stats: renderStats(); break;
        case Screen::Settings: renderSettings(); break;
        case Screen::GameOver: renderGameOver(); break;
        case Screen::Wireless: renderWireless(); break;
    }
    if (screen_ == Screen::Game && tutorialActive_) renderTutorialGuide();
    if (zoomCardId_ != 0) {
        renderZoom();
    } else if (feedbackUntil_ != 0) {
        renderFeedback();
    }
    renderCardFlights();
}

std::vector<MenuEntry> App::menuEntries() const {
    std::vector<MenuEntry> entries;
    if (hasSavedGame_) entries.push_back({"CONTINUAR PARTIDA", MenuAction::Continue});
    entries.push_back({"JUGAR CONTRA LA IA", MenuAction::Ai});
    entries.push_back({"PARTIDA LOCAL", MenuAction::Local});
    entries.push_back({"INALÁMBRICO LOCAL", MenuAction::Wireless});
    entries.push_back({"MODO ESTUDIO", MenuAction::Study});
    entries.push_back({"ESTADISTICAS", MenuAction::Stats});
    entries.push_back({"TUTORIAL INTERACTIVO", MenuAction::Tutorial});
    entries.push_back({"AJUSTES", MenuAction::Settings});
    entries.push_back({"SALIR", MenuAction::Exit});
    return entries;
}

void App::renderMenu() {
    drawImage("romfs:/images/logo.png", SDL_Rect{150, 105, 280, 280});
    drawText("JW TIMELINE", 38, kCream, 290, 418, 1, 0, FontFace::Display);
    drawText(
        "Cronología bíblica · un juego de cartas",
        24,
        kMuted,
        290,
        472,
        1,
        0,
        FontFace::Italic
    );
    drawGoldenAxis(92, 532, 396);
    drawCircle(290, 533, 5, kGold, true);

    const SDL_Rect panel{572, 58, 636, 590};
    drawParchmentPanel(panel);
    drawText("ELIGE TU PARTIDA", 25, kInk, panel.x + 38, panel.y + 32, 0, 0, FontFace::Display);
    drawText(
        "El mazo completo de 112 cartas",
        20,
        SDL_Color{124, 101, 61, 255},
        panel.x + 40,
        panel.y + 72,
        0,
        0,
        FontFace::Italic
    );

    const auto entries = menuEntries();
    const int rowHeight = std::min(72, (panel.y + panel.h - 28 - (panel.y + 118))
        / static_cast<int>(entries.size()));
    const bool compactRows = rowHeight < 65;
    int y = panel.y + 118;
    for (std::size_t index = 0; index < entries.size(); ++index) {
        const SDL_Rect rect{panel.x + 24, y, panel.w - 48, rowHeight};
        const bool selected = menuIndex_ == static_cast<int>(index);
        if (selected) {
            SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 34);
            SDL_RenderFillRect(renderer_, &rect);
            SDL_SetRenderDrawColor(renderer_, kGoldSoft.r, kGoldSoft.g, kGoldSoft.b, 255);
            const SDL_Rect accent{rect.x, rect.y + 8, 4, rect.h - 16};
            SDL_RenderFillRect(renderer_, &accent);
        }

        std::string description;
        switch (entries[index].action) {
            case MenuAction::Continue: description = "Retoma la última partida guardada"; break;
            case MenuAction::Ai: description = "Cuatro niveles de dificultad"; break;
            case MenuAction::Local: description = "De 2 a 6 jugadores en esta consola"; break;
            case MenuAction::Wireless: description = "Dos Switch directamente, sin router ni Internet"; break;
            case MenuAction::Study: description = "Fechas visibles y sin penalización"; break;
            case MenuAction::Stats: description = "Progreso y precisión en esta Switch"; break;
            case MenuAction::Tutorial: description = "Práctica guiada sin guardar datos"; break;
            case MenuAction::Settings: description = "Volumen, texto y animaciones"; break;
            case MenuAction::Exit: description = "Cerrar JW Timeline"; break;
        }
        drawText(
            entries[index].label,
            compactRows ? 16 : 18,
            selected ? SDL_Color{92, 68, 29, 255} : kInk,
            rect.x + 24,
            rect.y + (compactRows ? 6 : 13),
            0,
            0,
            FontFace::Display
        );
        drawText(
            description,
            compactRows ? 14 : 18,
            SDL_Color{126, 104, 67, 255},
            rect.x + 24,
            rect.y + (compactRows ? 31 : 42),
            0,
            0,
            FontFace::Body
        );
        drawText(
            selected ? "›" : "·",
            selected ? 30 : 24,
            selected ? kGoldSoft : SDL_Color{169, 148, 105, 255},
            rect.x + rect.w - 26,
            rect.y + (compactRows ? 9 : 17),
            1,
            0,
            FontFace::Body
        );
        if (index + 1 < entries.size()) {
            SDL_SetRenderDrawColor(renderer_, 120, 94, 48, 47);
            SDL_RenderDrawLine(
                renderer_,
                rect.x + 18,
                rect.y + rect.h - 1,
                rect.x + rect.w - 18,
                rect.y + rect.h - 1
            );
        }
        hits_.push_back({rect, HitKind::Menu, static_cast<int>(index)});
        y += rowHeight;
    }
    drawFooter("↑/↓ Elegir     A Confirmar     + Salir");
}

void App::renderWireless() {
    drawText("INALÁMBRICO LOCAL", 36, kCream, kScreenWidth / 2, 55, 1, 0, FontFace::Display);
    drawText("Dos Switch · conexión directa LDN · sin router ni Internet", 21, kMuted,
        kScreenWidth / 2, 104, 1, 0, FontFace::Italic);
    const SDL_Rect panel{230, 155, 820, 455};
    drawParchmentPanel(panel);
    const auto state = wireless_.state();
    int y = 224;
    const auto button = [this, &y](const std::string& label, int index, bool enabled = true) {
        const SDL_Rect rect{365, y, 550, 56};
        drawParchmentButton(rect, label, wirelessFocus_ == index, !enabled);
        if (enabled) hits_.push_back({rect, HitKind::WirelessItem, index});
        y += 68;
    };
    if (state == jwtl::net::LdnWireless::State::Idle || state == jwtl::net::LdnWireless::State::Error) {
        const std::string message = !wirelessMessage_.empty() ? wirelessMessage_ : wireless_.error();
        if (!message.empty()) drawText(message, 19, kRed, kScreenWidth / 2, 172, 1, 750);
        drawText("Tu nombre: " + setupNames_[0], 20, kInk, kScreenWidth / 2, 200, 1);
        y = 247;
        button("CREAR SALA DIRECTA", 0);
        button("BUSCAR SALA CERCANA", 1);
        button("CAMBIAR MI NOMBRE", 2);
        button("VOLVER", 3);
    } else if (state == jwtl::net::LdnWireless::State::Searching
        || state == jwtl::net::LdnWireless::State::Canceling) {
        drawText(state == jwtl::net::LdnWireless::State::Searching
            ? "Buscando salas cercanas..." : "Cancelando búsqueda...", 27, kInk, 640, 283, 1);
        drawText("La búsqueda se hace en segundo plano", 19, kInk, 640, 335, 1);
        y = 440; button("CANCELAR", 0);
    } else if (state == jwtl::net::LdnWireless::State::Results) {
        const auto& rooms = wireless_.rooms();
        drawText(rooms.empty() ? "No se encontraron salas compatibles" : "Salas cercanas (máximo 2 jugadores)",
            23, kInk, 640, 190, 1);
        for (std::size_t i = 0; i < rooms.size() && i < 3; ++i) {
            y = 244 + static_cast<int>(i) * 65;
            button("UNIRSE A " + rooms[i], static_cast<int>(i));
        }
        y = 450; button("BUSCAR DE NUEVO", 3); button("VOLVER", 4);
    } else if (wireless_.isHost()) {
        drawText("SALA CREADA · " + setupNames_[0], 25, kInk, 640, 206, 1);
        drawText(networkGuestName_.empty() ? "Esperando otra Switch..." : "Conectado: " + networkGuestName_,
            24, kInk, 640, 290, 1);
        y = 400; button("COMENZAR CON 2", 0, !networkGuestName_.empty() && wireless_.peerConnected());
        button("CANCELAR SALA", 1);
    } else {
        drawText("Conectado a " + wirelessMessage_, 24, kInk, 640, 240, 1);
        drawText("Esperando que el anfitrión comience...", 21, kInk, 640, 310, 1);
        y = 420; button("CANCELAR", 0);
    }
    drawFooter("↑/↓ Elegir     A Confirmar     B Cancelar");
}

void App::renderDecks() {
    drawText("ELIGE UN MAZO", 36, kCream, kScreenWidth / 2, 28, 1);
    drawText("Las cartas y reglas coinciden con la version web", 19, kMuted, kScreenWidth / 2, 76, 1);

    const auto& decks = jwtl::deckDefinitions();
    for (std::size_t index = 0; index < decks.size(); ++index) {
        const int column = static_cast<int>(index) % 3;
        const int row = static_cast<int>(index) / 3;
        const SDL_Rect rect{72 + column * 396, 122 + row * 166, 348, 134};
        const bool selected = deckIndex_ == static_cast<int>(index);
        drawPanel(
            rect,
            selected ? SDL_Color{201, 162, 39, 218} : kPanel,
            selected ? kCream : kGoldSoft
        );
        drawText(decks[index].name, 24, selected ? kInk : kCream, rect.x + 18, rect.y + 18);
        drawText(
            decks[index].description,
            18,
            selected ? SDL_Color{79, 60, 31, 255} : kMuted,
            rect.x + 18,
            rect.y + 58,
            0,
            rect.w - 36
        );
        const auto count = jwtl::cardIdsForDeck(decks[index].id).size();
        drawText(std::to_string(count) + " cartas", 17, selected ? kInk : kGoldSoft, rect.x + 18, rect.y + 105);
        hits_.push_back({rect, HitKind::Deck, static_cast<int>(index)});
    }
    drawFooter("Cruceta Elegir    A Continuar    B Volver");
}

int App::setupLastFocus() const {
    return pendingMode_ == jwtl::GameMode::Local ? setupPlayerCount_ + 1 : 2;
}

void App::renderSetup() {
    drawImage("romfs:/images/logo.png", SDL_Rect{28, 18, 70, 70});
    drawText(
        pendingMode_ == jwtl::GameMode::Local
            ? "CONFIGURAR PARTIDA LOCAL"
            : "JUGAR CONTRA LA IA",
        28,
        kCream,
        122,
        30,
        0,
        0,
        FontFace::Display
    );
    drawText(
        pendingMode_ == jwtl::GameMode::Local
            ? "Comparte la consola y juega por turnos"
            : "Elige tu rival y comienza la partida",
        21,
        kMuted,
        124,
        64,
        0,
        0,
        FontFace::Italic
    );
    const SDL_Rect panel{160, 104, 960, 532};
    drawParchmentPanel(panel);

    if (pendingMode_ == jwtl::GameMode::Local) {
        drawText("NÚMERO DE JUGADORES", 18, kInk, 220, 140, 0, 0, FontFace::Display);
        const SDL_Rect minus{656, 128, 58, 48};
        const SDL_Rect plus{806, 128, 58, 48};
        drawParchmentButton(minus, "−", setupFocus_ == 0);
        drawParchmentButton(plus, "+", setupFocus_ == 0);
        drawText(
            std::to_string(setupPlayerCount_),
            32,
            SDL_Color{92, 68, 29, 255},
            760,
            134,
            1,
            0,
            FontFace::Display
        );
        hits_.push_back({minus, HitKind::SetupCountMinus, 0});
        hits_.push_back({plus, HitKind::SetupCountPlus, 0});

        SDL_SetRenderDrawColor(renderer_, 120, 94, 48, 47);
        SDL_RenderDrawLine(renderer_, 220, 198, 1060, 198);
        drawText("NOMBRES", 18, kInk, 220, 218, 0, 0, FontFace::Display);
        for (int index = 0; index < setupPlayerCount_; ++index) {
            const int column = index % 2;
            const int row = index / 2;
            const SDL_Rect rect{220 + column * 440, 258 + row * 72, 400, 54};
            drawParchmentButton(rect, setupNames_[index], setupFocus_ == index + 1);
            hits_.push_back({rect, HitKind::SetupName, index});
        }
        const SDL_Rect start{420, 548, 440, 58};
        drawParchmentButton(start, "EMPEZAR PARTIDA", setupFocus_ == setupLastFocus());
        hits_.push_back({start, HitKind::SetupStart, 0});
        drawFooter("↑/↓ Mover     ←/→ Cambiar cantidad     A Editar/Empezar     B Volver");
        return;
    }

    drawText("TU NOMBRE", 18, kInk, 232, 150, 0, 0, FontFace::Display);
    const SDL_Rect nameRect{520, 132, 500, 56};
    drawParchmentButton(nameRect, setupNames_[0], setupFocus_ == 0);
    hits_.push_back({nameRect, HitKind::SetupName, 0});

    SDL_SetRenderDrawColor(renderer_, 120, 94, 48, 47);
    SDL_RenderDrawLine(renderer_, 220, 218, 1060, 218);
    drawText("DIFICULTAD DE LA IA", 18, kInk, 220, 246, 0, 0, FontFace::Display);
    const std::vector<std::string> difficulties{"FACIL", "NORMAL", "DIFICIL", "EXPERTO"};
    for (int index = 0; index < 4; ++index) {
        const SDL_Rect rect{220 + index * 210, 286, 190, 62};
        drawParchmentButton(rect, difficulties[index], setupDifficulty_ == index);
        if (setupFocus_ == 1 && setupDifficulty_ == index) {
            SDL_Rect focus{rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6};
            SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 210);
            SDL_RenderDrawRect(renderer_, &focus);
        }
        hits_.push_back({rect, HitKind::SetupDifficulty, index});
    }
    const std::vector<std::string> descriptions{
        "La IA se equivoca el 50% de las veces",
        "La IA se equivoca el 30% de las veces",
        "La IA se equivoca el 10% de las veces",
        "La IA siempre elige una posición válida"
    };
    drawText(
        descriptions[setupDifficulty_],
        21,
        SDL_Color{126, 104, 67, 255},
        kScreenWidth / 2,
        382,
        1,
        0,
        FontFace::Italic
    );

    const SDL_Rect start{420, 526, 440, 62};
    drawParchmentButton(start, "EMPEZAR PARTIDA", setupFocus_ == 2);
    hits_.push_back({start, HitKind::SetupStart, 0});
    drawFooter("↑/↓ Mover     ←/→ Dificultad     A Editar/Empezar     B Volver");
}

void App::renderGame() {
    if (game_.players().empty()) {
        returnToMenu();
        return;
    }
    int displayedPlayerIndex = networkGame_ ? networkOwner_ : game_.currentPlayerIndex();
    if (!networkGame_ && feedbackUntil_ != 0 && lastPlacement_.playerIndex >= 0
        && lastPlacement_.playerIndex < static_cast<int>(game_.players().size())) {
        displayedPlayerIndex = lastPlacement_.playerIndex;
    } else if (tutorialActive_ && tutorialStep_ >= jwtl::ui::TutorialStep::InspectTimeline) {
        displayedPlayerIndex = 0;
    }
    const auto& current = game_.players()[displayedPlayerIndex];

    // Cabecera compacta: conserva el lenguaje visual de la web sin gastar
    // la mitad de la pantalla panorámica.
    drawImage("romfs:/images/logo.png", SDL_Rect{22, 12, 72, 72});
    const auto& players = game_.players();
    const int playerCount = static_cast<int>(players.size());
    const int chipWidth = std::min(146, std::max(108, 850 / std::max(1, playerCount)));
    int chipX = 112;
    for (int index = 0; index < playerCount; ++index) {
        const bool active = index == game_.currentPlayerIndex();
        const SDL_Rect chip{chipX, 14, chipWidth, 36};
        drawPanel(
            chip,
            active ? SDL_Color{201, 162, 39, 45} : SDL_Color{20, 14, 8, 145},
            active ? kGoldSoft : SDL_Color{120, 94, 48, 92}
        );
        drawText(
            shorten(players[index].name, 12) + " · " + std::to_string(networkGame_
                ? networkHandCounts_[index] : static_cast<int>(players[index].hand.size())),
            14,
            active ? kGoldBright : kMuted,
            chip.x + chip.w / 2,
            chip.y + 9,
            1,
            0,
            FontFace::Display
        );
        chipX += chipWidth + 8;
    }
    drawText(
        "Es el turno de " + game_.players()[game_.currentPlayerIndex()].name + ".",
        21,
        kCream,
        114,
        55,
        0,
        0,
        FontFace::Italic
    );
    if (networkGame_ && (networkPending_ || !wirelessMessage_.empty())) {
        drawText(networkPending_ ? "Enviando jugada..." : wirelessMessage_, 16,
            networkPending_ ? kMuted : kRed, 620, 56, 1);
    }
    if (game_.isStudyMode()) {
        drawText(
            "MODO ESTUDIO · FECHAS VISIBLES",
            13,
            kGoldBright,
            1116,
            59,
            2,
            0,
            FontFace::Display
        );
    }
    const SDL_Rect pauseButton{1144, 18, 108, 44};
    drawButton(pauseButton, "PAUSA", false);
    hits_.push_back({pauseButton, HitKind::PauseButton, 0});
    SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 55);
    SDL_RenderDrawLine(renderer_, 18, 92, kScreenWidth - 18, 92);

    const auto& timeline = game_.timeline();
    constexpr int maxVisible = 5;
    const int timelineSize = static_cast<int>(timeline.size());
    const int center = timelineSize == 0
        ? 0
        : std::max(0, std::min(timelineSize - 1, timelineCenter_));
    const int maximumFirst = std::max(0, static_cast<int>(timeline.size()) - maxVisible);
    const int first = std::max(0, std::min(maximumFirst, center - maxVisible / 2));
    const int last = std::min(static_cast<int>(timeline.size()), first + maxVisible);
    const int visibleCards = last - first;
    constexpr int cardWidth = 132;
    constexpr int cardHeight = 200;
    constexpr int slotWidth = 54;
    const int totalWidth = visibleCards * cardWidth + (visibleCards + 1) * slotWidth;
    int x = (kScreenWidth - totalWidth) / 2;
    const int startX = x;
    constexpr int timelineY = 104;
    constexpr int axisY = timelineY + cardHeight / 2;

    drawGoldenAxis(startX - 18, axisY, totalWidth + 36);

    // Mazo y descarte flanquean el eje, igual que en la mesa web.
    const SDL_Rect deckRect{24, 126, 112, 168};
    drawCardRotated(0, SDL_Rect{deckRect.x + 5, deckRect.y - 5, deckRect.w, deckRect.h}, false, -2.3, true);
    drawCardRotated(0, SDL_Rect{deckRect.x + 2, deckRect.y - 2, deckRect.w, deckRect.h}, false, -1.1, true);
    drawCard(0, deckRect, false, false, true);
    drawText(
        "MAZO · " + std::to_string(networkGame_ ? networkDrawCount_ : static_cast<int>(game_.drawPile().size())),
        15,
        kMuted,
        deckRect.x + deckRect.w / 2,
        303,
        1,
        0,
        FontFace::Display
    );

    const SDL_Rect discardRect{1144, 126, 112, 168};
    if (game_.discardPile().empty()) {
        SDL_SetRenderDrawColor(renderer_, kGoldSoft.r, kGoldSoft.g, kGoldSoft.b, 120);
        SDL_RenderDrawRect(renderer_, &discardRect);
        SDL_Rect discardInner{
            discardRect.x + 4,
            discardRect.y + 4,
            discardRect.w - 8,
            discardRect.h - 8
        };
        SDL_RenderDrawRect(renderer_, &discardInner);
        drawText(
            "Vacío",
            21,
            kMuted,
            discardRect.x + discardRect.w / 2,
            discardRect.y + 70,
            1,
            0,
            FontFace::Italic
        );
    } else {
        const int discardSize = static_cast<int>(game_.discardPile().size());
        const int discardIndex = inspectionArea_ == InspectionArea::Discard
            ? std::max(0, std::min(discardSize - 1, inspectionIndex_))
            : discardSize - 1;
        const int discardCardId = game_.discardPile()[discardIndex];
        const bool cardFlyingToDiscard = feedbackUntil_ != 0 && !lastPlacement_.correct
            && discardCardId == lastPlacement_.cardId;
        if (!cardFlyingToDiscard) {
            drawCard(discardCardId, discardRect, false,
                inspectionArea_ == InspectionArea::Discard);
        }
        hits_.push_back({discardRect, HitKind::DiscardCard, discardCardId});
    }
    const std::string discardLabel = inspectionArea_ == InspectionArea::Discard
        ? "DESCARTE · " + std::to_string(inspectionIndex_ + 1)
            + "/" + std::to_string(game_.discardPile().size())
        : "DESCARTE · " + std::to_string(game_.discardPile().size());
    drawText(
        discardLabel,
        14,
        inspectionArea_ == InspectionArea::Discard ? kGoldBright : kMuted,
        discardRect.x + discardRect.w / 2,
        303,
        1,
        0,
        FontFace::Display
    );

    for (int slot = first; slot <= last; ++slot) {
        const bool selected = (selectingTimeline_ && selectedTimelineSlot_ == slot)
            || (feedbackUntil_ != 0 && !lastPlacement_.correct && selectedTimelineSlot_ == slot);
        const int slotCenterX = x + slotWidth / 2;
        if (selected) {
            drawCircle(slotCenterX, axisY, 34, SDL_Color{201, 162, 39, 38}, true);
            drawCircle(slotCenterX, axisY, 30, kGoldBright, false);
        }
        drawCircle(slotCenterX, axisY, 25, SDL_Color{18, 12, 6, 235}, true);
        drawCircle(
            slotCenterX,
            axisY,
            25,
            selected ? kGoldBright : SDL_Color{201, 162, 39, 180},
            false,
            !selected
        );
        SDL_SetRenderDrawColor(
            renderer_,
            selected ? kCream.r : kGold.r,
            selected ? kCream.g : kGold.g,
            selected ? kCream.b : kGold.b,
            255
        );
        SDL_RenderDrawLine(renderer_, slotCenterX, axisY - 10, slotCenterX, axisY + 10);
        SDL_RenderDrawLine(renderer_, slotCenterX - 10, axisY, slotCenterX + 10, axisY);
        if (slot == 0) {
            drawText(
                "ANTES",
                12,
                kGoldBright,
                slotCenterX,
                axisY - 49,
                1,
                0,
                FontFace::Display
            );
        } else if (slot == timelineSize) {
            drawText(
                "DESPUÉS",
                12,
                kGoldBright,
                slotCenterX,
                axisY - 49,
                1,
                0,
                FontFace::Display
            );
        }
        hits_.push_back({SDL_Rect{x, timelineY, slotWidth, cardHeight}, HitKind::TimelineSlot, slot});
        x += slotWidth;
        if (slot < last) {
            const SDL_Rect cardRect{x, timelineY, cardWidth, cardHeight};
            const bool inspected = inspectionArea_ == InspectionArea::Timeline
                && inspectionIndex_ == slot;
            const bool cardFlyingToTimeline = feedbackUntil_ != 0 && lastPlacement_.correct
                && timeline[slot] == lastPlacement_.cardId;
            if (!cardFlyingToTimeline) drawCard(timeline[slot], cardRect, false, inspected);
            if (cardHighlighted(timelineHighlights_, timeline[slot])) drawHighlight(cardRect);
            hits_.push_back({cardRect, HitKind::TimelineCard, timeline[slot]});
            const jwtl::Card* card = jwtl::findCard(timeline[slot]);
            if (card) {
                const SDL_Rect yearRect{x - 3, timelineY + cardHeight + 7, cardWidth + 6, 30};
                drawPanel(
                    yearRect,
                    SDL_Color{201, 162, 39, 28},
                    SDL_Color{201, 162, 39, 120}
                );
                drawText(
                    formatYear(card->year),
                    14,
                    kGoldBright,
                    yearRect.x + yearRect.w / 2,
                    yearRect.y + 7,
                    1,
                    0,
                    FontFace::Display
                );
            }
            x += cardWidth;
        }
    }

    if (first > 0) {
        drawText(
            "‹ " + std::to_string(first),
            22,
            kMuted,
            startX - 16,
            axisY - 14,
            2,
            0,
            FontFace::Body
        );
    }
    if (last < static_cast<int>(timeline.size())) {
        drawText(
            std::to_string(timeline.size() - last) + " ›",
            22,
            kMuted,
            startX + totalWidth + 16,
            axisY - 14,
            0,
            0,
            FontFace::Body
        );
    }

    const int handCount = static_cast<int>(current.hand.size());
    const bool inspectingTimeline = inspectionArea_ == InspectionArea::Timeline;
    const bool inspectingDiscard = inspectionArea_ == InspectionArea::Discard;
    const bool showingStatus = selectingTimeline_ || inspectingTimeline || inspectingDiscard;
    const SDL_Rect handTitle{
        showingStatus ? 400 : 480,
        354,
        showingStatus ? 480 : 320,
        38
    };
    std::string handStatus = "Tu mano · " + std::to_string(handCount)
        + (handCount == 1 ? " carta" : " cartas");
    if (selectingTimeline_) {
        handStatus = "Selecciona un + en la línea de tiempo";
    } else if (inspectingTimeline) {
        handStatus = "Timeline · carta " + std::to_string(inspectionIndex_ + 1)
            + " de " + std::to_string(timeline.size());
    } else if (inspectingDiscard) {
        handStatus = "Descarte · carta " + std::to_string(inspectionIndex_ + 1)
            + " de " + std::to_string(game_.discardPile().size());
    }
    drawPanel(
        handTitle,
        SDL_Color{16, 11, 6, 190},
        showingStatus
            ? SDL_Color{229, 201, 106, 170}
            : SDL_Color{168, 133, 60, 95}
    );
    drawText(
        handStatus,
        showingStatus ? 21 : 22,
        showingStatus ? kGoldBright : kMuted,
        handTitle.x + handTitle.w / 2,
        handTitle.y + 7,
        1,
        0,
        FontFace::Italic
    );

    constexpr int handWidth = 148;
    constexpr int handHeight = 224;
    const int handStep = handCount <= 4 ? 116 : std::max(84, 620 / std::max(1, handCount - 1));
    const int totalHandWidth = handCount == 0
        ? 0
        : handWidth + std::max(0, handCount - 1) * handStep;
    const int handStartX = (kScreenWidth - totalHandWidth) / 2;
    constexpr int handBottom = 657;

    // Primero se pintan las cartas no seleccionadas; la activa queda encima,
    // como en el abanico táctil de la web.
    for (int index = 0; index < handCount; ++index) {
        if (
            !current.isAI
            && inspectionArea_ == InspectionArea::None
            && selectedHandIndex_ == index
        ) {
            continue;
        }
        const double offset = index - (handCount - 1) * 0.5;
        const double angle = std::max(-11.0, std::min(11.0, offset * 5.2));
        const int yOffset = static_cast<int>(std::round(std::abs(offset) * 8.0));
        const SDL_Rect rect{
            handStartX + index * handStep,
            handBottom - handHeight + yOffset,
            handWidth,
            handHeight
        };
        const bool replacementFlying = feedbackUntil_ != 0
            && cardFlightInProgress(current.hand[index]);
        if (replacementFlying) continue;
        drawCardRotated(
            current.hand[index],
            rect,
            game_.isStudyMode(),
            angle,
            current.isAI
        );
        if (!current.isAI && cardHighlighted(handHighlights_[displayedPlayerIndex], current.hand[index])) {
            drawHighlight(rect);
        }
        if (!current.isAI) {
            if (!(tutorialActive_ && tutorialStep_ >= jwtl::ui::TutorialStep::InspectTimeline)) {
                hits_.push_back({rect, HitKind::HandCard, index});
            }
        }
    }

    if (current.isAI) {
        drawText(
            current.name + " está pensando...",
            23,
            kGoldBright,
            kScreenWidth / 2,
            632,
            1,
            0,
            FontFace::Italic
        );
    } else if (
        inspectionArea_ == InspectionArea::None
        && selectedHandIndex_ < handCount
    ) {
        constexpr int selectedWidth = 176;
        constexpr int selectedHeight = 266;
        const int baseCenterX = handStartX + selectedHandIndex_ * handStep + handWidth / 2;
        const SDL_Rect selectedRect{
            baseCenterX - selectedWidth / 2,
            handBottom - selectedHeight,
            selectedWidth,
            selectedHeight
        };
        if (!cardFlightInProgress(current.hand[selectedHandIndex_])) {
            drawCard(current.hand[selectedHandIndex_], selectedRect, game_.isStudyMode(), true);
            if (cardHighlighted(handHighlights_[displayedPlayerIndex], current.hand[selectedHandIndex_])) {
                drawHighlight(selectedRect);
            }
            if (!(tutorialActive_ && tutorialStep_ >= jwtl::ui::TutorialStep::InspectTimeline)) {
                hits_.push_back({selectedRect, HitKind::HandCard, selectedHandIndex_});
            }
        }
    }
    if (tutorialActive_ && tutorialStep_ >= jwtl::ui::TutorialStep::InspectTimeline
        && inspectionArea_ == InspectionArea::None) {
        drawFooter("Y Inspeccionar Timeline     ←/→ Recorrer     B Salir del tutorial");
    } else if (inspectionArea_ != InspectionArea::None) {
        drawFooter("←/→ Carta    L/R Salto    A/X Ampliar    Y Timeline    ZR Descarte    B Volver");
    } else {
        drawFooter(
            networkGame_ && !networkCanPlay()
                ? "Tu mano sigue visible · espera tu turno · X Ampliar · Y Timeline · ZR Descarte"
                : selectingTimeline_
                ? "←/→ Posición     L/R Salto     A Colocar     B Cancelar     + Pausa"
                : "←/→ Mano    A Colocar    X Ampliar    Y Timeline    ZR Descarte    + Pausa"
        );
    }
}

void App::renderPassTurn() {
    const auto& current = game_.players()[game_.currentPlayerIndex()];
    drawImage("romfs:/images/logo.png", SDL_Rect{30, 20, 72, 72});
    const SDL_Rect panel{330, 132, 620, 438};
    drawPanel(panel, SDL_Color{27, 19, 11, 248}, kGoldSoft);
    const SDL_Rect inner{panel.x + 7, panel.y + 7, panel.w - 14, panel.h - 14};
    SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 50);
    SDL_RenderDrawRect(renderer_, &inner);
    drawText("CAMBIO DE TURNO", 29, kGoldBright, kScreenWidth / 2, 178, 1, 0, FontFace::Display);
    drawGoldenAxis(470, 237, 340);
    drawCircle(kScreenWidth / 2, 238, 5, kGold, true);
    drawText("Entrega la consola a", 24, kMuted, kScreenWidth / 2, 270, 1, 0, FontFace::Italic);
    drawText(current.name, 43, kCream, kScreenWidth / 2, 320, 1, 0, FontFace::Display);
    const SDL_Rect button{440, 430, 400, 62};
    drawButton(button, "A · MOSTRAR MI MANO", true);
    hits_.push_back({button, HitKind::PauseItem, 3});
    drawFooter("A Continuar     + Pausa");
}

void App::renderPause() {
    SDL_SetRenderDrawColor(renderer_, 0, 0, 0, 180);
    const SDL_Rect overlay{0, 0, kScreenWidth, kScreenHeight};
    SDL_RenderFillRect(renderer_, &overlay);
    const SDL_Rect panel{370, 126, 540, 440};
    drawPanel(panel, SDL_Color{27, 19, 11, 250}, kGoldSoft);
    const SDL_Rect inner{panel.x + 7, panel.y + 7, panel.w - 14, panel.h - 14};
    SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 50);
    SDL_RenderDrawRect(renderer_, &inner);
    drawText("PAUSA", 34, kCream, kScreenWidth / 2, 176, 1, 0, FontFace::Display);
    drawText(
        "Las preferencias se guardan por separado",
        21,
        kMuted,
        kScreenWidth / 2,
        225,
        1,
        0,
        FontFace::Italic
    );
    const std::vector<std::string> labels{
        "CONTINUAR",
        tutorialActive_ ? "SALIR DEL TUTORIAL" : (networkGame_ ? "SALIR DE LA SALA" : "GUARDAR Y VOLVER AL MENU"),
        "AJUSTES"
    };
    for (int index = 0; index < 3; ++index) {
        const SDL_Rect rect{435, 275 + index * 68, 410, 56};
        drawButton(rect, labels[index], menuIndex_ == index);
        hits_.push_back({rect, HitKind::PauseItem, index});
    }
    drawFooter("↑/↓ Mover     A Elegir     B Continuar");
}

void App::renderSettings() {
    const SDL_Rect panel{300, 96, 680, 520};
    drawParchmentPanel(panel);
    drawText("AJUSTES", 34, kInk, kScreenWidth / 2, 132, 1, 0, FontFace::Display);
    drawText(
        "Tus preferencias se guardan automáticamente",
        19, SDL_Color{126, 104, 67, 255}, kScreenWidth / 2, 180, 1, 620, FontFace::Italic
    );
    const std::vector<std::pair<std::string, std::string>> values{
        {"Volumen", settings_.volume == 0 ? "Silencio" : std::to_string(settings_.volume * 10) + "%"},
        {"Tamaño del texto", settings_.largeText ? "Grande" : "Normal"},
        {"Reducir animaciones", settings_.reduceMotion ? "Activado" : "Desactivado"},
    };
    for (int index = 0; index < static_cast<int>(values.size()); ++index) {
        const SDL_Rect row{365, 238 + index * 78, 550, 58};
        drawParchmentButton(row, "", settingsFocus_ == index);
        drawText(values[index].first, 20, kInk, row.x + 20, row.y + 18, 0, 0, FontFace::Display);
        const SDL_Rect minus{row.x + 312, row.y + 6, 48, 46};
        const SDL_Rect plus{row.x + row.w - 56, row.y + 6, 48, 46};
        drawParchmentButton(minus, "−", settingsFocus_ == index);
        drawParchmentButton(plus, "+", settingsFocus_ == index);
        drawText(values[index].second, 19, kInk, row.x + 410, row.y + 18, 1, 0, FontFace::Display);
        hits_.push_back({minus, HitKind::SettingsItem, index + 10});
        hits_.push_back({plus, HitKind::SettingsItem, index});
    }
    const SDL_Rect back{470, 492, 340, 54};
    drawParchmentButton(back, "VOLVER", settingsFocus_ == 3);
    hits_.push_back({back, HitKind::SettingsItem, 3});
    if (settingsSaveFailed_) {
        drawText("No se pudieron guardar los ajustes en la SD.", 18, kRed, kScreenWidth / 2, 568, 1);
    }
    drawFooter("↑/↓ Elegir     ←/→ o A Cambiar     B Volver");
}

void App::renderStats() {
    drawImage("romfs:/images/logo.png", SDL_Rect{28, 18, 70, 70});
    drawText(
        "ESTADÍSTICAS EN ESTA SWITCH",
        29,
        kCream,
        122,
        30,
        0,
        0,
        FontFace::Display
    );
    drawText("Tu progreso sin conexión", 21, kMuted, 124, 64, 0, 0, FontFace::Italic);
    const SDL_Rect panel{190, 108, 900, 510};
    drawParchmentPanel(panel);

    const std::vector<std::pair<std::string, std::string>> rows{
        {"Partidas jugadas", std::to_string(stats_.gamesPlayed)},
        {"Victorias", std::to_string(stats_.gamesWon)},
        {"Derrotas", std::to_string(stats_.gamesLost)},
        {"Precision", std::to_string(static_cast<int>(std::round(stats_.accuracy()))) + "%"},
        {"Mejor racha", std::to_string(stats_.longestWinStreak)},
        {"Tiempo total", formatDuration(stats_.totalPlaySeconds)},
        {"Victoria mas rapida", stats_.fastestWinSeconds < 0 ? "—" : formatDuration(stats_.fastestWinSeconds)},
    };
    for (std::size_t index = 0; index < rows.size(); ++index) {
        const int y = 138 + static_cast<int>(index) * 57;
        drawText(rows[index].first, 21, SDL_Color{92, 75, 46, 255}, 250, y);
        drawText(rows[index].second, 20, kInk, 1030, y + 2, 2, 0, FontFace::Display);
        SDL_SetRenderDrawColor(renderer_, kGoldSoft.r, kGoldSoft.g, kGoldSoft.b, 70);
        SDL_RenderDrawLine(renderer_, 250, y + 40, 1030, y + 40);
    }
    const SDL_Rect back{470, 552, 340, 50};
    drawParchmentButton(back, "VOLVER", true);
    hits_.push_back({back, HitKind::Back, 0});
    drawFooter("A/B Volver");
}

void App::renderGameOver() {
    const auto& winner = game_.players()[game_.winnerIndex()];
    drawImage("romfs:/images/logo.png", SDL_Rect{96, 178, 270, 270});
    drawText(
        game_.isStudyMode() ? "SESIÓN COMPLETADA" : "PARTIDA TERMINADA",
        30,
        kGoldBright,
        760,
        104,
        1,
        0,
        FontFace::Display
    );
    const SDL_Rect panel{470, 154, 580, 430};
    drawParchmentPanel(panel);
    drawText("GANADOR", 16, SDL_Color{126, 104, 67, 255}, 760, 196, 1, 0, FontFace::Display);
    drawText(winner.name, 42, kInk, 760, 230, 1, 0, FontFace::Display);
    drawGoldenAxis(596, 300, 328);
    drawCircle(760, 301, 5, kGold, true);
    drawText(
        std::to_string(game_.timeline().size()) + " cartas en la linea temporal",
        22,
        SDL_Color{126, 104, 67, 255},
        760,
        329,
        1,
        0,
        FontFace::Italic
    );

    const std::vector<std::string> labels = networkGame_
        ? std::vector<std::string>{"VOLVER AL MENU"}
        : std::vector<std::string>{"REVANCHA", "VOLVER AL MENU"};
    for (int index = 0; index < static_cast<int>(labels.size()); ++index) {
        const SDL_Rect rect{570, 402 + index * 72, 380, 54};
        drawParchmentButton(rect, labels[index], menuIndex_ == index);
        hits_.push_back({rect, HitKind::GameOverItem, index});
    }
    drawFooter("↑/↓ Mover     A Elegir");
}

void App::renderFeedback() {
    SDL_SetRenderDrawColor(renderer_, 0, 0, 0, 165);
    const SDL_Rect overlay{0, 0, kScreenWidth, kScreenHeight};
    SDL_RenderFillRect(renderer_, &overlay);
    const SDL_Color color = lastPlacement_.correct ? kGreen : kRed;
    const SDL_Rect panel{300, 178, 680, 350};
    drawPanel(panel, SDL_Color{24, 17, 10, 250}, color);
    const SDL_Rect inner{panel.x + 8, panel.y + 8, panel.w - 16, panel.h - 16};
    SDL_SetRenderDrawColor(renderer_, color.r, color.g, color.b, 55);
    SDL_RenderDrawRect(renderer_, &inner);
    if (!cardFlightInProgress(lastPlacement_.cardId)) {
        drawCard(lastPlacement_.cardId, SDL_Rect{338, 222, 150, 227}, true, false);
    }
    drawText(
        lastPlacement_.correct ? "¡CORRECTO!" : "POSICIÓN INCORRECTA",
        31,
        color,
        540,
        228,
        0,
        0,
        FontFace::Display
    );
    const jwtl::Card* card = jwtl::findCard(lastPlacement_.cardId);
    if (card) {
        drawText(
            card->name,
            24,
            kCream,
            540,
            292,
            0,
            390,
            FontFace::Display
        );
        drawText(
            formatYear(card->year) + " · " + card->bibleRef,
            21,
            kMuted,
            540,
            375,
            0,
            390,
            FontFace::Italic
        );
        if (!lastPlacement_.correct && lastPlacement_.replacementCardId != 0) {
            drawText(
                "Se ha añadido una carta nueva a la mano.",
                19,
                kGoldBright,
                540,
                430,
                0,
                390,
                FontFace::Italic
            );
        }
    }
}

void App::renderTutorialGuide() {
    if (tutorialStep_ == jwtl::ui::TutorialStep::ChooseCard) {
        const auto& player = game_.players()[game_.currentPlayerIndex()];
        if (!player.isAI && selectedHandIndex_ >= 0
            && selectedHandIndex_ < static_cast<int>(player.hand.size())) {
            drawHighlight(handCardRect(static_cast<int>(player.hand.size()), selectedHandIndex_, true));
        }
    } else if (tutorialStep_ == jwtl::ui::TutorialStep::PlaceCard) {
        drawHighlight(timelineSlotRect(static_cast<int>(game_.timeline().size()),
            selectedTimelineSlot_, timelineCenter_));
    } else if (tutorialStep_ == jwtl::ui::TutorialStep::InspectTimeline) {
        const SDL_Rect timelineArea{160, 98, 960, 252};
        drawHighlight(timelineArea);
    } else {
        const SDL_Rect timelineArea{160, 98, 960, 252};
        drawHighlight(timelineArea);
    }

    SDL_Rect panel{230, 4, 880, 82};
    drawPanel(panel, SDL_Color{18, 12, 6, 238}, tutorialWrongSlot_ ? kRed : kGoldBright);
    std::string heading;
    std::string instructions;
    switch (tutorialStep_) {
        case jwtl::ui::TutorialStep::ChooseCard:
            heading = "PRÁCTICA 1/3 · ELIGE UNA CARTA";
            instructions = "Usa ←/→ para elegirla; pulsa A para ver los + disponibles.";
            break;
        case jwtl::ui::TutorialStep::PlaceCard:
            heading = "PRÁCTICA 2/3 · ELIGE UN + Y COLOCA";
            instructions = tutorialWrongSlot_
                ? "Ese lugar no encaja: mueve el + y vuelve a probar. No has perdido carta."
                : "Mueve el + con ←/→; A coloca. B sale del tutorial.";
            break;
        case jwtl::ui::TutorialStep::InspectTimeline:
            heading = "PRÁCTICA 3/3 · INSPECCIONA EL TIMELINE";
            instructions = "Pulsa Y para recorrerlo; L/R saltan cinco cartas. B sale cuando quieras.";
            break;
        case jwtl::ui::TutorialStep::Complete:
            heading = "TUTORIAL COMPLETADO";
            instructions = "Ya elegiste, colocaste e inspeccionaste. Pulsa B para volver al menú.";
            break;
    }
    drawText(heading, 21, tutorialWrongSlot_ ? kRed : kGoldBright,
        panel.x + 22, panel.y + 12, 0, panel.w - 44, FontFace::Display);
    drawText(instructions, 18, kCream, panel.x + 22, panel.y + 46, 0,
        panel.w - 44, FontFace::Body);
}

void App::renderCardFlights() {
    const std::uint32_t now = SDL_GetTicks();
    for (const auto& flight : cardFlights_) {
        if (static_cast<std::int32_t>(now - flight.beginsAt) < 0) continue;
        const std::uint32_t elapsed = now - flight.beginsAt;
        if (elapsed >= flight.duration) continue;
        const double linear = static_cast<double>(elapsed) / flight.duration;
        const double t = linear * linear * (3.0 - 2.0 * linear);
        const auto lerp = [t](int from, int to) {
            return static_cast<int>(std::round(from + (to - from) * t));
        };
        const SDL_Rect rect{
            lerp(flight.from.x, flight.to.x),
            lerp(flight.from.y, flight.to.y),
            lerp(flight.from.w, flight.to.w),
            lerp(flight.from.h, flight.to.h),
        };
        drawCard(flight.cardId, rect, !flight.faceDown, true, flight.faceDown);
    }
}

bool App::cardHighlighted(const std::vector<CardHighlight>& highlights, int cardId) const {
    for (const auto& highlight : highlights) {
        if (highlight.cardId == cardId && (highlight.pending || highlight.elapsed < 2000)) return true;
    }
    return false;
}

bool App::cardFlightInProgress(int cardId) const {
    const std::uint32_t now = SDL_GetTicks();
    for (const auto& flight : cardFlights_) {
        if (flight.cardId == cardId
            && static_cast<std::int32_t>(now - flight.beginsAt) < static_cast<std::int32_t>(flight.duration)) {
            return true;
        }
    }
    return false;
}

void App::updateCardHighlights(std::uint32_t now) {
    const std::uint32_t delta = now - highlightLastTick_;
    highlightLastTick_ = now;
    const bool gameVisible = screen_ == Screen::Game && feedbackUntil_ == 0 && zoomCardId_ == 0;
    const bool timelineVisible = gameVisible;
    for (auto& highlight : timelineHighlights_) {
        if (highlight.pending && timelineVisible) {
            highlight.pending = false;
            highlight.started = true;
        } else if (highlight.started && timelineVisible) {
            highlight.elapsed += delta;
        }
    }
    timelineHighlights_.erase(std::remove_if(timelineHighlights_.begin(), timelineHighlights_.end(),
        [](const CardHighlight& highlight) { return highlight.started && highlight.elapsed >= 2000; }),
        timelineHighlights_.end());

    for (std::size_t playerIndex = 0; playerIndex < handHighlights_.size(); ++playerIndex) {
        bool ownerVisible = gameVisible && (networkGame_ ? networkOwner_ : game_.currentPlayerIndex()) == static_cast<int>(playerIndex)
            && playerIndex < game_.players().size() && !game_.players()[playerIndex].isAI;
        if (tutorialActive_ && playerIndex == 0
            && tutorialStep_ >= jwtl::ui::TutorialStep::InspectTimeline) ownerVisible = gameVisible;
        for (auto& highlight : handHighlights_[playerIndex]) {
            if (highlight.pending && ownerVisible) {
                highlight.pending = false;
                highlight.started = true;
            } else if (highlight.started && ownerVisible) {
                highlight.elapsed += delta;
            }
        }
        auto& highlights = handHighlights_[playerIndex];
        highlights.erase(std::remove_if(highlights.begin(), highlights.end(),
            [](const CardHighlight& highlight) { return highlight.started && highlight.elapsed >= 2000; }),
            highlights.end());
    }
}

void App::renderZoom() {
    SDL_SetRenderDrawColor(renderer_, 0, 0, 0, 172);
    const SDL_Rect overlay{0, 0, kScreenWidth, kScreenHeight};
    SDL_RenderFillRect(renderer_, &overlay);
    const SDL_Rect panel{250, 52, 780, 616};
    drawPanel(panel, SDL_Color{25, 18, 10, 248}, SDL_Color{201, 162, 39, 150});
    const SDL_Rect inner{panel.x + 7, panel.y + 7, panel.w - 14, panel.h - 14};
    SDL_SetRenderDrawColor(renderer_, kGold.r, kGold.g, kGold.b, 45);
    SDL_RenderDrawRect(renderer_, &inner);
    drawText(
        "CARTA AMPLIADA",
        17,
        kGoldBright,
        kScreenWidth / 2,
        72,
        1,
        0,
        FontFace::Display
    );
    const SDL_Rect card{286, 126, 280, 422};
    drawCard(zoomCardId_, card, zoomRevealYear_, true);
    const jwtl::Card* zoomed = jwtl::findCard(zoomCardId_);
    if (zoomed) {
        const SDL_Rect details{594, 132, 398, 400};
        drawParchmentPanel(details);
        const int titleSize = 20;
        const int renderedTitleSize = settings_.largeText ? titleSize + 2 : titleSize;
        TextureInfo* titleTexture = textTexture(
            shorten(zoomed->name, 72), renderedTitleSize, kInk, details.w - 48, FontFace::Display
        );
        const int titleHeight = titleTexture ? titleTexture->height : 64;
        drawText(shorten(zoomed->name, 72), titleSize, kInk, details.x + 24, details.y + 28, 0,
            details.w - 48, FontFace::Display);
        drawText(zoomed->bibleRef.empty() ? "Sin referencia bíblica" : zoomed->bibleRef,
            20, SDL_Color{126, 104, 67, 255}, details.x + 24,
            details.y + 52 + titleHeight, 0,
            details.w - 48, FontFace::Italic);
    }
    if (zoomRevealYear_) {
        if (zoomed) {
            const SDL_Rect year{594, 444, 398, 52};
            drawPanel(year, SDL_Color{36, 26, 14, 245}, SDL_Color{201, 162, 39, 180});
            drawText(
                formatYear(zoomed->year),
                20,
                kGoldBright,
                year.x + year.w / 2,
                year.y + 9,
                1,
                0,
                FontFace::Display
            );
        }
    }
    int count = 0;
    if (zoomOrigin_ == InspectionArea::Timeline) count = static_cast<int>(game_.timeline().size());
    else if (zoomOrigin_ == InspectionArea::Discard) count = static_cast<int>(game_.discardPile().size());
    else if (zoomOrigin_ == InspectionArea::Hand && zoomPlayerIndex_ >= 0
        && zoomPlayerIndex_ < static_cast<int>(game_.players().size())) {
        count = static_cast<int>(game_.players()[zoomPlayerIndex_].hand.size());
    }
    if (count > 0) {
        drawText(std::to_string(zoomIndex_ + 1) + " / " + std::to_string(count)
            + "     L/R Saltar 5 · ←/→ Anterior/siguiente",
            18, kMuted, kScreenWidth / 2, 570, 1, 0, FontFace::Italic);
    }
    drawText("A / B / X Cerrar · toca ‹ / ›",
        18, kMuted, kScreenWidth / 2, 608, 1, 0, FontFace::Italic);
    const SDL_Rect previous = zoomPreviousRect();
    const SDL_Rect next = zoomNextRect();
    drawButton(previous, "‹", false);
    drawButton(next, "›", false);
}

void App::moveZoom(int direction) {
    std::vector<int> cards;
    if (zoomOrigin_ == InspectionArea::Timeline) cards = game_.timeline();
    else if (zoomOrigin_ == InspectionArea::Discard) cards = game_.discardPile();
    else if (zoomOrigin_ == InspectionArea::Hand && zoomPlayerIndex_ >= 0
        && zoomPlayerIndex_ < static_cast<int>(game_.players().size())) {
        cards = game_.players()[zoomPlayerIndex_].hand;
    }
    if (cards.empty()) return;
    const int next = jwtl::ui::boundedCollectionIndex(zoomIndex_, direction, static_cast<int>(cards.size()));
    if (next < 0 || next == zoomIndex_) return;
    zoomIndex_ = next;
    zoomCardId_ = cards[zoomIndex_];
    zoomRevealYear_ = zoomOrigin_ != InspectionArea::Hand || game_.isStudyMode();
    if (zoomOrigin_ == InspectionArea::Hand) selectedHandIndex_ = zoomIndex_;
    if (zoomOrigin_ == InspectionArea::Timeline) {
        inspectionIndex_ = zoomIndex_;
        timelineCenter_ = zoomIndex_;
    }
    if (zoomOrigin_ == InspectionArea::Discard) inspectionIndex_ = zoomIndex_;
    audio_.click();
}

u64 App::stickNavigationButtons() {
    const HidAnalogStickState left = padGetStickPos(&pad_, 0);
    const HidAnalogStickState right = padGetStickPos(&pad_, 1);
    const auto magnitudeSquared = [](const HidAnalogStickState& stick) {
        return static_cast<std::int64_t>(stick.x) * stick.x
            + static_cast<std::int64_t>(stick.y) * stick.y;
    };
    const HidAnalogStickState stick = magnitudeSquared(left) >= magnitudeSquared(right)
        ? left
        : right;

    constexpr int deadZone = 0x4200;
    const int absoluteX = std::abs(stick.x);
    const int absoluteY = std::abs(stick.y);
    u64 direction = 0;
    if (std::max(absoluteX, absoluteY) >= deadZone) {
        // Una sola dirección por paso evita dobles saltos al mover el stick
        // ligeramente en diagonal.
        if (absoluteX > absoluteY) {
            direction = stick.x < 0 ? HidNpadButton_Left : HidNpadButton_Right;
        } else {
            direction = stick.y < 0 ? HidNpadButton_Down : HidNpadButton_Up;
        }
    }

    const std::uint32_t now = SDL_GetTicks();
    if (direction == 0) {
        stickDirection_ = 0;
        stickRepeatAt_ = 0;
        return 0;
    }
    if (direction != stickDirection_) {
        stickDirection_ = direction;
        stickRepeatAt_ = now + 300;
        return direction;
    }
    if (
        stickRepeatAt_ != 0
        && static_cast<std::int32_t>(now - stickRepeatAt_) >= 0
    ) {
        stickRepeatAt_ = now + 115;
        return direction;
    }
    return 0;
}

void App::handleButtons(u64 down) {
    if (zoomCardId_ != 0) {
        if (down & HidNpadButton_Left) moveZoom(-1);
        if (down & HidNpadButton_Right) moveZoom(1);
        if (down & HidNpadButton_L) moveZoom(-5);
        if (down & HidNpadButton_R) moveZoom(5);
        if (down & (HidNpadButton_A | HidNpadButton_B | HidNpadButton_X)) {
            zoomCardId_ = 0;
            zoomRevealYear_ = false;
            zoomOrigin_ = InspectionArea::None;
            audio_.click();
        }
        return;
    }
    if (tutorialActive_ && screen_ == Screen::Game && (down & HidNpadButton_B)) {
        exitTutorial();
        return;
    }
    if (feedbackUntil_ != 0) {
        return;
    }

    if (down & HidNpadButton_Plus) {
        if (screen_ == Screen::Menu) {
            running_ = false;
        } else if (
            screen_ == Screen::Game
            || screen_ == Screen::PassTurn
            || screen_ == Screen::Pause
        ) {
            if (screen_ == Screen::Pause) {
                screen_ = screenBeforePause_;
            } else {
                screenBeforePause_ = screen_;
                screen_ = Screen::Pause;
                menuIndex_ = 0;
            }
            audio_.click();
        }
        return;
    }

    switch (screen_) {
        case Screen::Menu: {
            const int count = static_cast<int>(menuEntries().size());
            if (down & HidNpadButton_Up) menuIndex_ = (menuIndex_ + count - 1) % count;
            if (down & HidNpadButton_Down) menuIndex_ = (menuIndex_ + 1) % count;
            if (down & HidNpadButton_A) activateMenu();
            break;
        }
        case Screen::Settings:
            if (down & HidNpadButton_Up) settingsFocus_ = (settingsFocus_ + 3) % 4;
            if (down & HidNpadButton_Down) settingsFocus_ = (settingsFocus_ + 1) % 4;
            if (down & HidNpadButton_Left) changeSetting(-1);
            if (down & HidNpadButton_Right) changeSetting(1);
            if (down & HidNpadButton_A) {
                if (settingsFocus_ == 3) screen_ = settingsReturnScreen_;
                else changeSetting(1);
            }
            if (down & HidNpadButton_B) screen_ = settingsReturnScreen_;
            break;
        case Screen::Decks: {
            if (down & HidNpadButton_Left) deckIndex_ = std::max(0, deckIndex_ - 1);
            if (down & HidNpadButton_Right) deckIndex_ = std::min(8, deckIndex_ + 1);
            if (down & HidNpadButton_Up) deckIndex_ = std::max(0, deckIndex_ - 3);
            if (down & HidNpadButton_Down) deckIndex_ = std::min(8, deckIndex_ + 3);
            if (down & HidNpadButton_A) selectDeck();
            if (down & HidNpadButton_B) returnToMenu();
            break;
        }
        case Screen::Setup: {
            const int last = setupLastFocus();
            if (down & HidNpadButton_Up) setupFocus_ = (setupFocus_ + last) % (last + 1);
            if (down & HidNpadButton_Down) setupFocus_ = (setupFocus_ + 1) % (last + 1);
            if (down & HidNpadButton_Left) {
                if (pendingMode_ == jwtl::GameMode::Local && setupFocus_ == 0) {
                    setupPlayerCount_ = std::max(2, setupPlayerCount_ - 1);
                } else if (pendingMode_ != jwtl::GameMode::Local && setupFocus_ == 1) {
                    setupDifficulty_ = (setupDifficulty_ + 3) % 4;
                }
            }
            if (down & HidNpadButton_Right) {
                if (pendingMode_ == jwtl::GameMode::Local && setupFocus_ == 0) {
                    setupPlayerCount_ = std::min(6, setupPlayerCount_ + 1);
                } else if (pendingMode_ != jwtl::GameMode::Local && setupFocus_ == 1) {
                    setupDifficulty_ = (setupDifficulty_ + 1) % 4;
                }
            }
            setupFocus_ = std::min(setupFocus_, setupLastFocus());
            if (down & HidNpadButton_A) activateSetup();
            if (down & HidNpadButton_B) returnToMenu();
            break;
        }
        case Screen::Game: {
            const auto& timeline = game_.timeline();
            const auto& discard = game_.discardPile();
            if (down & HidNpadButton_Y) {
                if (!timeline.empty()) {
                    if (inspectionArea_ == InspectionArea::Timeline) {
                        inspectionArea_ = InspectionArea::None;
                    } else {
                        inspectionArea_ = InspectionArea::Timeline;
                        inspectionIndex_ = std::max(
                            0,
                            std::min(static_cast<int>(timeline.size()) - 1, timelineCenter_)
                        );
                        timelineCenter_ = inspectionIndex_;
                        if (tutorialActive_ && tutorialStep_ == jwtl::ui::TutorialStep::InspectTimeline) {
                            tutorialStep_ = jwtl::ui::advanceTutorial(
                                tutorialStep_, jwtl::ui::TutorialAction::InspectTimeline
                            );
                        }
                    }
                    selectingTimeline_ = false;
                    audio_.click();
                }
                break;
            }
            if (down & HidNpadButton_ZR) {
                if (!discard.empty()) {
                    if (inspectionArea_ == InspectionArea::Discard) {
                        inspectionArea_ = InspectionArea::None;
                    } else {
                        inspectionArea_ = InspectionArea::Discard;
                        inspectionIndex_ = static_cast<int>(discard.size()) - 1;
                    }
                    selectingTimeline_ = false;
                    audio_.click();
                }
                break;
            }
            if (inspectionArea_ != InspectionArea::None) {
                const int cardCount = inspectionArea_ == InspectionArea::Timeline
                    ? static_cast<int>(timeline.size())
                    : static_cast<int>(discard.size());
                if (cardCount <= 0) {
                    inspectionArea_ = InspectionArea::None;
                    break;
                }
                if (down & HidNpadButton_Left) {
                    inspectionIndex_ = std::max(0, inspectionIndex_ - 1);
                }
                if (down & HidNpadButton_Right) {
                    inspectionIndex_ = std::min(cardCount - 1, inspectionIndex_ + 1);
                }
                if (down & HidNpadButton_L) {
                    inspectionIndex_ = std::max(0, inspectionIndex_ - 5);
                }
                if (down & HidNpadButton_R) {
                    inspectionIndex_ = std::min(cardCount - 1, inspectionIndex_ + 5);
                }
                if (inspectionArea_ == InspectionArea::Timeline) {
                    timelineCenter_ = inspectionIndex_;
                }
                if (down & (HidNpadButton_A | HidNpadButton_X)) {
                    zoomCardId_ = inspectionArea_ == InspectionArea::Timeline
                        ? timeline[inspectionIndex_]
                        : discard[inspectionIndex_];
                    zoomRevealYear_ = true;
                    zoomOrigin_ = inspectionArea_;
                    zoomIndex_ = inspectionIndex_;
                    zoomPlayerIndex_ = -1;
                    audio_.click();
                }
                if (down & HidNpadButton_B) {
                    inspectionArea_ = InspectionArea::None;
                    audio_.click();
                }
                break;
            }
            if (!networkGame_ && game_.players()[game_.currentPlayerIndex()].isAI) break;
            const int handOwner = networkGame_ ? networkOwner_ : game_.currentPlayerIndex();
            const int handCount = static_cast<int>(game_.players()[handOwner].hand.size());
            if (!selectingTimeline_) {
                if (down & HidNpadButton_Left) selectedHandIndex_ = std::max(0, selectedHandIndex_ - 1);
                if (down & HidNpadButton_Right) selectedHandIndex_ = std::min(handCount - 1, selectedHandIndex_ + 1);
                if ((down & HidNpadButton_A) && (!networkGame_ || networkCanPlay())) {
                    selectingTimeline_ = true;
                    if (tutorialActive_ && tutorialStep_ == jwtl::ui::TutorialStep::ChooseCard) {
                        tutorialStep_ = jwtl::ui::advanceTutorial(
                            tutorialStep_, jwtl::ui::TutorialAction::SelectCard
                        );
                    }
                }
                if ((down & HidNpadButton_X) && selectedHandIndex_ < handCount) {
                    zoomCardId_ = game_.players()[handOwner].hand[selectedHandIndex_];
                    zoomRevealYear_ = game_.isStudyMode();
                    zoomOrigin_ = InspectionArea::Hand;
                    zoomIndex_ = selectedHandIndex_;
                    zoomPlayerIndex_ = handOwner;
                }
            } else {
                const int maxSlot = static_cast<int>(game_.timeline().size());
                if (down & HidNpadButton_Left) selectedTimelineSlot_ = std::max(0, selectedTimelineSlot_ - 1);
                if (down & HidNpadButton_Right) selectedTimelineSlot_ = std::min(maxSlot, selectedTimelineSlot_ + 1);
                if (down & HidNpadButton_L) selectedTimelineSlot_ = std::max(0, selectedTimelineSlot_ - 5);
                if (down & HidNpadButton_R) selectedTimelineSlot_ = std::min(maxSlot, selectedTimelineSlot_ + 5);
                if (tutorialActive_ && (down & (HidNpadButton_Left | HidNpadButton_Right | HidNpadButton_L | HidNpadButton_R))) {
                    tutorialWrongSlot_ = false;
                }
                timelineCenter_ = std::min(std::max(0, maxSlot - 1), selectedTimelineSlot_);
                if (down & HidNpadButton_A) attemptPlacement();
                if (down & HidNpadButton_B) selectingTimeline_ = false;
            }
            break;
        }
        case Screen::PassTurn:
            if (down & HidNpadButton_A) {
                screen_ = Screen::Game;
                resetGameSelection();
                audio_.click();
            }
            break;
        case Screen::Pause:
            if (down & HidNpadButton_Up) menuIndex_ = (menuIndex_ + 2) % 3;
            if (down & HidNpadButton_Down) menuIndex_ = (menuIndex_ + 1) % 3;
            if (down & HidNpadButton_A) {
                activateHit({{}, HitKind::PauseItem, menuIndex_});
            }
            if (down & HidNpadButton_B) screen_ = screenBeforePause_;
            break;
        case Screen::Stats:
            if (down & (HidNpadButton_A | HidNpadButton_B)) returnToMenu();
            break;
        case Screen::GameOver:
            if (!networkGame_ && (down & HidNpadButton_Up)) menuIndex_ = (menuIndex_ + 1) % 2;
            if (!networkGame_ && (down & HidNpadButton_Down)) menuIndex_ = (menuIndex_ + 1) % 2;
            if (down & HidNpadButton_A) activateHit({{}, HitKind::GameOverItem, menuIndex_});
            break;
        case Screen::Wireless: {
            const auto state = wireless_.state();
            if (state == jwtl::net::LdnWireless::State::Results) {
                const int lastRoom = std::min(3, static_cast<int>(wireless_.rooms().size())) - 1;
                if (down & HidNpadButton_Up) {
                    if (wirelessFocus_ == 4) wirelessFocus_ = 3;
                    else if (wirelessFocus_ == 3 && lastRoom >= 0) wirelessFocus_ = lastRoom;
                    else wirelessFocus_ = std::max(0, wirelessFocus_ - 1);
                }
                if (down & HidNpadButton_Down) {
                    if (wirelessFocus_ < lastRoom) ++wirelessFocus_;
                    else if (wirelessFocus_ < 3) wirelessFocus_ = 3;
                    else wirelessFocus_ = 4;
                }
            } else {
                const int max = state == jwtl::net::LdnWireless::State::Idle
                    || state == jwtl::net::LdnWireless::State::Error ? 3 : (wireless_.isHost() ? 1 : 0);
                if (down & HidNpadButton_Up) wirelessFocus_ = std::max(0, wirelessFocus_ - 1);
                if (down & HidNpadButton_Down) wirelessFocus_ = std::min(max, wirelessFocus_ + 1);
            }
            if (down & HidNpadButton_B) { leaveWireless(); returnToMenu(); }
            if (down & HidNpadButton_A) activateHit({{}, HitKind::WirelessItem, wirelessFocus_});
            break;
        }
    }
}

void App::handleTouch(int x, int y) {
    if (zoomCardId_ != 0) {
        if (contains(zoomPreviousRect(), x, y)) moveZoom(-1);
        else if (contains(zoomNextRect(), x, y)) moveZoom(1);
        else {
            zoomCardId_ = 0;
            zoomRevealYear_ = false;
            zoomOrigin_ = InspectionArea::None;
        }
        return;
    }
    if (feedbackUntil_ != 0) {
        return;
    }
    for (auto iterator = hits_.rbegin(); iterator != hits_.rend(); ++iterator) {
        if (contains(iterator->rect, x, y)) {
            activateHit(*iterator);
            return;
        }
    }
}

void App::activateHit(const HitTarget& hit) {
    audio_.click();
    switch (hit.kind) {
        case HitKind::Menu:
            menuIndex_ = hit.value;
            activateMenu();
            break;
        case HitKind::Deck:
            deckIndex_ = hit.value;
            selectDeck();
            break;
        case HitKind::SetupName:
            setupFocus_ = pendingMode_ == jwtl::GameMode::Local ? hit.value + 1 : 0;
            editName(hit.value);
            break;
        case HitKind::SetupDifficulty:
            setupFocus_ = 1;
            setupDifficulty_ = hit.value;
            break;
        case HitKind::SetupCountMinus:
            setupFocus_ = 0;
            setupPlayerCount_ = std::max(2, setupPlayerCount_ - 1);
            break;
        case HitKind::SetupCountPlus:
            setupFocus_ = 0;
            setupPlayerCount_ = std::min(6, setupPlayerCount_ + 1);
            break;
        case HitKind::SetupStart:
            setupFocus_ = setupLastFocus();
            startConfiguredGame();
            break;
        case HitKind::HandCard:
            selectedHandIndex_ = hit.value;
            selectingTimeline_ = false;
            inspectionArea_ = InspectionArea::None;
            if (tutorialActive_ && tutorialStep_ == jwtl::ui::TutorialStep::ChooseCard) {
                tutorialStep_ = jwtl::ui::advanceTutorial(
                    tutorialStep_, jwtl::ui::TutorialAction::SelectCard
                );
            }
            break;
        case HitKind::TimelineCard:
            zoomCardId_ = hit.value;
            zoomRevealYear_ = true;
            zoomOrigin_ = InspectionArea::Timeline;
            zoomPlayerIndex_ = -1;
            zoomIndex_ = static_cast<int>(std::find(game_.timeline().begin(), game_.timeline().end(), hit.value) - game_.timeline().begin());
            break;
        case HitKind::DiscardCard:
            zoomCardId_ = hit.value;
            zoomRevealYear_ = true;
            zoomOrigin_ = InspectionArea::Discard;
            zoomPlayerIndex_ = -1;
            zoomIndex_ = static_cast<int>(std::find(game_.discardPile().begin(), game_.discardPile().end(), hit.value) - game_.discardPile().begin());
            break;
        case HitKind::TimelineSlot:
            selectedTimelineSlot_ = hit.value;
            selectingTimeline_ = true;
            inspectionArea_ = InspectionArea::None;
            timelineCenter_ = std::max(0, hit.value - 1);
            tutorialWrongSlot_ = false;
            attemptPlacement();
            break;
        case HitKind::PauseButton:
            screenBeforePause_ = screen_;
            screen_ = Screen::Pause;
            menuIndex_ = 0;
            break;
        case HitKind::PauseItem:
            if (hit.value == 0) {
                screen_ = screenBeforePause_;
            } else if (hit.value == 1) {
                if (tutorialActive_) {
                    returnToMenu();
                } else {
                    if (sdMounted_ && !networkGame_) jwtl::saveGameFile(kGameSavePath, game_);
                    hasSavedGame_ = sdMounted_ && jwtl::fileExists(kGameSavePath);
                    returnToMenu();
                }
            } else if (hit.value == 3) {
                screen_ = Screen::Game;
                resetGameSelection();
            } else if (hit.value == 2) {
                settingsReturnScreen_ = Screen::Pause;
                settingsFocus_ = 0;
                screen_ = Screen::Settings;
            }
            break;
        case HitKind::SettingsItem:
            settingsFocus_ = hit.value >= 10 ? hit.value - 10 : hit.value;
            if (settingsFocus_ == 3) screen_ = settingsReturnScreen_;
            else changeSetting(hit.value >= 10 ? -1 : 1);
            break;
        case HitKind::GameOverItem:
            if (hit.value == 0) { if (networkGame_) returnToMenu(); else beginRematch(); }
            else returnToMenu();
            break;
        case HitKind::WirelessItem: {
            const auto state = wireless_.state();
            if (state == jwtl::net::LdnWireless::State::Idle || state == jwtl::net::LdnWireless::State::Error) {
                if (hit.value == 0) startWirelessHost();
                else if (hit.value == 1) startWirelessSearch();
                else if (hit.value == 2) editName(0);
                else returnToMenu();
            } else if (state == jwtl::net::LdnWireless::State::Results) {
                if (hit.value >= 0 && hit.value < std::min(3, static_cast<int>(wireless_.rooms().size()))) {
                    wirelessRoomIndex_ = hit.value;
                    wirelessMessage_ = wireless_.rooms()[hit.value];
                    wirelessFocus_ = 0;
                    networkHelloSent_ = false;
                    networkWaitSince_ = SDL_GetTicks();
                    if (!wireless_.join(hit.value, setupNames_[0])) wirelessMessage_.clear();
                } else if (hit.value == 3) startWirelessSearch();
                else returnToMenu();
            } else if (wireless_.isHost()) {
                if (hit.value == 0 && !networkGuestName_.empty() && wireless_.peerConnected()) startWirelessGame();
                else if (hit.value == 1) returnToMenu();
            } else returnToMenu();
            break;
        }
        case HitKind::Back:
            returnToMenu();
            break;
    }
}

void App::activateMenu() {
    const auto entries = menuEntries();
    if (menuIndex_ < 0 || menuIndex_ >= static_cast<int>(entries.size())) {
        return;
    }
    audio_.click();
    switch (entries[menuIndex_].action) {
        case MenuAction::Continue:
            resumeSavedGame();
            break;
        case MenuAction::Ai:
            pendingMode_ = jwtl::GameMode::Ai;
            deckIndex_ = 0;
            setupFocus_ = 0;
            screen_ = Screen::Setup;
            break;
        case MenuAction::Local:
            pendingMode_ = jwtl::GameMode::Local;
            deckIndex_ = 0;
            setupFocus_ = 0;
            screen_ = Screen::Setup;
            break;
        case MenuAction::Wireless:
            wirelessFocus_ = 0;
            wirelessMessage_.clear();
            screen_ = Screen::Wireless;
            break;
        case MenuAction::Study:
            pendingMode_ = jwtl::GameMode::Study;
            deckIndex_ = 0;
            setupDifficulty_ = static_cast<int>(jwtl::AIDifficulty::Easy);
            startConfiguredGame();
            break;
        case MenuAction::Stats:
            screen_ = Screen::Stats;
            break;
        case MenuAction::Tutorial:
            startTutorial();
            break;
        case MenuAction::Settings:
            settingsReturnScreen_ = Screen::Menu;
            settingsFocus_ = 0;
            screen_ = Screen::Settings;
            break;
        case MenuAction::Exit:
            running_ = false;
            break;
    }
}

void App::selectDeck() {
    audio_.click();
    if (pendingMode_ == jwtl::GameMode::Study) {
        setupDifficulty_ = static_cast<int>(jwtl::AIDifficulty::Easy);
        startConfiguredGame();
        return;
    }
    setupFocus_ = 0;
    screen_ = Screen::Setup;
}

void App::activateSetup() {
    audio_.click();
    if (pendingMode_ == jwtl::GameMode::Local) {
        if (setupFocus_ == 0) return;
        if (setupFocus_ <= setupPlayerCount_) {
            editName(setupFocus_ - 1);
            return;
        }
    } else {
        if (setupFocus_ == 0) {
            editName(0);
            return;
        }
        if (setupFocus_ == 1) return;
    }
    startConfiguredGame();
}

void App::editName(int playerIndex) {
    if (playerIndex < 0 || playerIndex >= static_cast<int>(setupNames_.size())) {
        return;
    }
    SwkbdConfig keyboard;
    if (R_FAILED(swkbdCreate(&keyboard, 0))) {
        return;
    }
    swkbdConfigMakePresetUserName(&keyboard);
    swkbdConfigSetHeaderText(&keyboard, "Nombre del jugador");
    swkbdConfigSetGuideText(&keyboard, "Escribe un nombre");
    swkbdConfigSetOkButtonText(&keyboard, "Aceptar");
    swkbdConfigSetStringLenMax(&keyboard, 20);
    swkbdConfigSetInitialText(&keyboard, setupNames_[playerIndex].c_str());
    char output[64]{};
    const Result result = swkbdShow(&keyboard, output, sizeof(output));
    swkbdClose(&keyboard);
    if (R_SUCCEEDED(result) && output[0] != '\0') {
        setupNames_[playerIndex] = output;
        clearTextCache();
    }
}

void App::leaveWireless() {
    wireless_.cancel();
    authority_.reset();
    networkGame_ = false;
    networkPending_ = false;
    networkHelloSent_ = false;
    networkEventPending_ = false;
    deferredWirelessFrames_.clear();
    networkGuestName_.clear();
    networkRevision_ = 0;
    game_ = jwtl::Game{};
}

void App::startWirelessHost() {
    wirelessMessage_.clear();
    networkGuestName_.clear();
    wirelessFocus_ = 0;
    networkWaitSince_ = SDL_GetTicks();
    wireless_.host(setupNames_[0]);
}

void App::startWirelessSearch() {
    wirelessMessage_.clear();
    wirelessFocus_ = 0;
    wireless_.search();
}

bool App::networkCanPlay() const {
    return networkGame_ && wireless_.peerConnected() && !networkPending_
        && game_.currentPlayerIndex() == networkOwner_ && !game_.isGameOver();
}

void App::startWirelessGame() {
    if (!wireless_.isHost() || !wireless_.peerConnected() || networkGuestName_.empty()) return;
    const auto seed = static_cast<std::uint32_t>(std::time(nullptr)) ^ SDL_GetTicks();
    if (!game_.start(jwtl::GameMode::Local, "complete", 2, jwtl::AIDifficulty::Normal, seed)) {
        wirelessMessage_ = "No se pudo iniciar el mazo";
        return;
    }
    game_.setPlayerName(0, setupNames_[0]);
    game_.setPlayerName(1, networkGuestName_);
    authority_ = std::make_unique<jwtl::net::Authority>(game_);
    networkRevision_ = 0;
    networkOwner_ = 0;
    networkGame_ = true;
    networkPending_ = false;
    networkDrawCount_ = static_cast<int>(game_.drawPile().size());
    for (int i = 0; i < 2; ++i) networkHandCounts_[i] = static_cast<int>(game_.players()[i].hand.size());
    cardFlights_.clear(); timelineHighlights_.clear();
    for (auto& highlights : handHighlights_) highlights.clear();
    feedbackUntil_ = 0; aiTurnDue_ = 0; resultRecorded_ = false;
    resetGameSelection();
    if (!wireless_.send(jwtl::net::Kind::Start,
        jwtl::net::encodeView(game_.viewForPlayer(1, networkRevision_)))) {
        wirelessMessage_ = "No se pudo enviar el inicio";
        leaveWireless();
        screen_ = Screen::Wireless;
        return;
    }
    screen_ = Screen::Game;
}

void App::pollWireless() {
    std::vector<jwtl::net::Frame> frames;
    wireless_.poll(frames);
    if (wireless_.state() == jwtl::net::LdnWireless::State::Error) {
        wirelessMessage_ = wireless_.error();
        if (networkGame_) { leaveWireless(); screen_ = Screen::Wireless; wirelessFocus_ = 0; }
        return;
    }
    if (wireless_.state() == jwtl::net::LdnWireless::State::Idle) return;
    if (networkGame_ && !wireless_.isHost() && feedbackUntil_ != 0) {
        if (deferredWirelessFrames_.size() + frames.size() > 16) {
            wirelessMessage_ = "Demasiadas actualizaciones pendientes";
            leaveWireless(); screen_ = Screen::Wireless; return;
        }
        deferredWirelessFrames_.insert(deferredWirelessFrames_.end(), frames.begin(), frames.end());
        return;
    }
    if (!deferredWirelessFrames_.empty()) {
        deferredWirelessFrames_.insert(deferredWirelessFrames_.end(), frames.begin(), frames.end());
        frames.swap(deferredWirelessFrames_);
        deferredWirelessFrames_.clear();
    }
    if (wireless_.state() == jwtl::net::LdnWireless::State::Results && wireless_.rooms().empty()) wirelessFocus_ = 3;
    const auto now = SDL_GetTicks();
    if (!wireless_.isHost() && wireless_.peerConnected() && !networkHelloSent_ && !networkGame_) {
        const std::vector<std::uint8_t> name(setupNames_[0].begin(), setupNames_[0].end());
        networkHelloSent_ = wireless_.send(jwtl::net::Kind::Hello, name);
    }
    if (wireless_.state() == jwtl::net::LdnWireless::State::Joining
        && static_cast<std::int32_t>(now - networkWaitSince_) > 20000) {
        wirelessMessage_ = "Tiempo agotado al conectar";
        wireless_.cancel(); screen_ = Screen::Wireless; return;
    }
    if ((networkPending_ || networkEventPending_)
        && static_cast<std::int32_t>(now - networkWaitSince_) > 20000) {
        wirelessMessage_ = "La actualización no recibió respuesta";
        leaveWireless(); screen_ = Screen::Wireless; return;
    }
    for (const auto& frame : frames) {
        if (wireless_.isHost()) {
            if (!networkGame_ && frame.kind == jwtl::net::Kind::Hello) {
                const std::string name(frame.data.begin(), frame.data.end());
                const bool valid = !name.empty() && name.size() <= 48
                    && std::all_of(name.begin(), name.end(), [](unsigned char c) { return c >= 0x20 && c != 0x7f; });
                if (!valid || !networkGuestName_.empty()) { wirelessMessage_ = "Saludo de jugador no válido"; leaveWireless(); screen_ = Screen::Wireless; return; }
                networkGuestName_ = name;
            } else if (networkGame_ && frame.kind == jwtl::net::Kind::Move) {
                jwtl::net::Move move;
                if (!jwtl::net::decodeMove(frame.data, move)) { wirelessMessage_ = "Jugada de red malformada"; leaveWireless(); screen_ = Screen::Wireless; return; }
                const auto result = authority_->place(1, move);
                if (!result.valid) {
                    wireless_.send(jwtl::net::Kind::Error, {});
                    continue;
                }
                networkRevision_ = authority_->revision();
                jwtl::net::PublicEvent event{networkRevision_, result};
                wireless_.send(jwtl::net::Kind::Event, jwtl::net::encodeEvent(event));
                wireless_.send(jwtl::net::Kind::View,
                    jwtl::net::encodeView(game_.viewForPlayer(1, networkRevision_)));
                for (int i = 0; i < 2; ++i) networkHandCounts_[i] = static_cast<int>(game_.players()[i].hand.size());
                networkDrawCount_ = static_cast<int>(game_.drawPile().size());
                jwtl::PlacementResult visible = result;
                visible.replacementCardId = 0; // Rival's draw is never shown on the host display.
                processPlacement(visible, SDL_Rect{200, 18, 112, 168});
            } else {
                wirelessMessage_ = "Mensaje inesperado del jugador";
                leaveWireless(); screen_ = Screen::Wireless; return;
            }
        } else if (!networkGame_ && frame.kind == jwtl::net::Kind::Start) {
            jwtl::NetworkView view;
            if (!jwtl::net::decodeView(frame.data, view) || view.owner != 1
                || view.revision != 0 || !game_.applyNetworkView(view)) {
                wirelessMessage_ = "Estado inicial inválido"; leaveWireless(); screen_ = Screen::Wireless; return;
            }
            networkOwner_ = 1; networkGame_ = true; networkRevision_ = 0;
            wirelessMessage_.clear();
            networkDrawCount_ = view.drawCount;
            networkHandCounts_[0] = view.handCounts[0]; networkHandCounts_[1] = view.handCounts[1];
            cardFlights_.clear(); timelineHighlights_.clear();
            for (auto& highlights : handHighlights_) highlights.clear();
            feedbackUntil_ = 0; aiTurnDue_ = 0; resultRecorded_ = false;
            resetGameSelection(); screen_ = Screen::Game;
        } else if (networkGame_ && frame.kind == jwtl::net::Kind::Event) {
            jwtl::net::PublicEvent event;
            if (networkEventPending_ || !jwtl::net::decodeEvent(frame.data, event)
                || event.revision != networkRevision_ + 1
                || event.placement.playerIndex != game_.currentPlayerIndex()
                || event.placement.timelineIndex > static_cast<int>(game_.timeline().size())
                || event.placement.correct != jwtl::Game::canPlaceCard(event.placement.cardId,
                    game_.timeline(), event.placement.timelineIndex)
                || (event.placement.playerIndex != networkOwner_ && event.placement.replacementCardId != 0)
                || (event.placement.correct && event.placement.replacementCardId != 0)) {
                wirelessMessage_ = "Evento de partida inválido"; leaveWireless(); screen_ = Screen::Wireless; return;
            }
            if (event.placement.playerIndex == networkOwner_) {
                const auto& hand = game_.players()[networkOwner_].hand;
                if (std::find(hand.begin(), hand.end(), event.placement.cardId) == hand.end()) {
                    wirelessMessage_ = "Carta propia inconsistente"; leaveWireless(); screen_ = Screen::Wireless; return;
                }
            }
            networkEvent_ = event; networkEventPending_ = true;
            networkWaitSince_ = now;
        } else if (networkGame_ && frame.kind == jwtl::net::Kind::View) {
            jwtl::NetworkView view;
            if (!networkEventPending_ || !jwtl::net::decodeView(frame.data, view)
                || view.owner != 1 || view.revision != networkEvent_.revision
                || !game_.applyNetworkView(view)) {
                wirelessMessage_ = "Vista de partida inválida"; leaveWireless(); screen_ = Screen::Wireless; return;
            }
            networkRevision_ = view.revision;
            networkDrawCount_ = view.drawCount;
            networkHandCounts_[0] = view.handCounts[0]; networkHandCounts_[1] = view.handCounts[1];
            networkPending_ = false; networkEventPending_ = false;
            auto result = networkEvent_.placement;
            result.nextPlayerIndex = view.current;
            processPlacement(result, result.playerIndex == networkOwner_
                ? SDL_Rect{520, 410, 148, 224} : SDL_Rect{200, 18, 112, 168});
        } else if (networkGame_ && frame.kind == jwtl::net::Kind::Error) {
            networkPending_ = false;
            wirelessMessage_ = "Jugada rechazada por el anfitrión";
            selectingTimeline_ = false;
        } else {
            wirelessMessage_ = "Mensaje inesperado del anfitrión";
            leaveWireless(); screen_ = Screen::Wireless; return;
        }
    }
}

void App::startConfiguredGame() {
    const auto& decks = jwtl::deckDefinitions();
    if (deckIndex_ < 0 || deckIndex_ >= static_cast<int>(decks.size())) {
        return;
    }
    const auto seed = static_cast<std::uint32_t>(std::time(nullptr))
        ^ static_cast<std::uint32_t>(SDL_GetTicks());
    if (!game_.start(
        pendingMode_,
        decks[deckIndex_].id,
        setupPlayerCount_,
        static_cast<jwtl::AIDifficulty>(setupDifficulty_),
        seed
    )) {
        return;
    }
    const int nameCount = pendingMode_ == jwtl::GameMode::Local ? setupPlayerCount_ : 1;
    for (int index = 0; index < nameCount; ++index) {
        game_.setPlayerName(index, setupNames_[index]);
    }
    resultRecorded_ = false;
    tutorialActive_ = false;
    cardFlights_.clear();
    timelineHighlights_.clear();
    for (auto& highlights : handHighlights_) highlights.clear();
    feedbackUntil_ = 0;
    aiTurnDue_ = 0;
    resetGameSelection();
    screen_ = Screen::Game;
    if (sdMounted_) {
        jwtl::saveGameFile(kGameSavePath, game_);
        hasSavedGame_ = true;
    }
}

void App::resumeSavedGame() {
    jwtl::Game loaded;
    if (!sdMounted_ || !jwtl::loadGameFile(kGameSavePath, loaded)) {
        jwtl::deleteGameFile(kGameSavePath);
        hasSavedGame_ = false;
        menuIndex_ = 0;
        return;
    }
    game_ = std::move(loaded);
    tutorialActive_ = false;
    cardFlights_.clear();
    timelineHighlights_.clear();
    for (auto& highlights : handHighlights_) highlights.clear();
    resultRecorded_ = false;
    resetGameSelection();
    if (game_.isGameOver()) {
        finishCompletedGame();
        return;
    }
    screen_ = game_.mode() == jwtl::GameMode::Local ? Screen::PassTurn : Screen::Game;
    scheduleAiIfNeeded();
}

void App::resetGameSelection() {
    selectedHandIndex_ = 0;
    selectedTimelineSlot_ = 0;
    selectingTimeline_ = false;
    inspectionArea_ = InspectionArea::None;
    inspectionIndex_ = 0;
    zoomCardId_ = 0;
    zoomOrigin_ = InspectionArea::None;
    zoomPlayerIndex_ = -1;
    zoomRevealYear_ = false;
    // Keep a newly placed correct card visible for its post-feedback highlight.
    if (timelineHighlights_.empty()) {
        timelineCenter_ = std::max(0, static_cast<int>(game_.timeline().size()) - 1);
    }
}

void App::attemptPlacement() {
    if (
        screen_ != Screen::Game
        || feedbackUntil_ != 0
        || (networkGame_ && !networkCanPlay())
        || game_.players()[game_.currentPlayerIndex()].isAI
    ) {
        return;
    }
    const auto& hand = game_.players()[game_.currentPlayerIndex()].hand;
    if (selectedHandIndex_ < 0 || selectedHandIndex_ >= static_cast<int>(hand.size())) {
        return;
    }
    const int cardId = hand[selectedHandIndex_];
    if (tutorialActive_ && !jwtl::Game::canPlaceCard(cardId, game_.timeline(), selectedTimelineSlot_)) {
        tutorialWrongSlot_ = true;
        audio_.incorrect();
        return;
    }
    const SDL_Rect sourceRect = handCardRect(static_cast<int>(hand.size()), selectedHandIndex_, true);
    if (networkGame_ && networkOwner_ == 1) {
        wirelessMessage_.clear();
        networkPending_ = wireless_.send(jwtl::net::Kind::Move,
            jwtl::net::encodeMove({networkRevision_, 1, cardId, selectedTimelineSlot_}));
        networkWaitSince_ = SDL_GetTicks();
        return;
    }
    const jwtl::PlacementResult result = networkGame_
        ? authority_->place(0, {networkRevision_, 0, cardId, selectedTimelineSlot_})
        : game_.placeCard(cardId, selectedTimelineSlot_);
    if (networkGame_ && result.valid) {
        networkRevision_ = authority_->revision();
        jwtl::net::PublicEvent event{networkRevision_, result};
        event.placement.replacementCardId = 0; // Guest cannot see host replacement.
        wireless_.send(jwtl::net::Kind::Event, jwtl::net::encodeEvent(event));
        wireless_.send(jwtl::net::Kind::View,
            jwtl::net::encodeView(game_.viewForPlayer(1, networkRevision_)));
        networkHandCounts_[0] = static_cast<int>(game_.players()[0].hand.size());
        networkHandCounts_[1] = static_cast<int>(game_.players()[1].hand.size());
        networkDrawCount_ = static_cast<int>(game_.drawPile().size());
    }
    if (tutorialActive_ && result.valid) {
        tutorialWrongSlot_ = false;
        tutorialStep_ = jwtl::ui::advanceTutorial(
            tutorialStep_, jwtl::ui::TutorialAction::PlaceCorrectly
        );
    }
    processPlacement(result, sourceRect);
}

void App::startTutorial() {
    constexpr std::uint32_t practiceSeed = 0x4a57544c;
    if (!game_.start(jwtl::GameMode::Ai, "complete", 2, jwtl::AIDifficulty::Normal, practiceSeed)) {
        return;
    }
    game_.setPlayerName(0, "Práctica");
    game_.setPlayerName(1, "Rival oculto");
    tutorialActive_ = true;
    tutorialStep_ = jwtl::ui::TutorialStep::ChooseCard;
    tutorialWrongSlot_ = false;
    resultRecorded_ = false;
    cardFlights_.clear();
    timelineHighlights_.clear();
    for (auto& highlights : handHighlights_) highlights.clear();
    feedbackUntil_ = 0;
    aiTurnDue_ = 0;
    highlightLastTick_ = SDL_GetTicks();
    resetGameSelection();
    screen_ = Screen::Game;
}

void App::exitTutorial() {
    if (!tutorialActive_) return;
    returnToMenu();
}

void App::processPlacement(const jwtl::PlacementResult& result, const SDL_Rect& sourceRect) {
    if (!result.valid) {
        return;
    }
    if (networkGame_) {
        zoomCardId_ = 0;
        zoomOrigin_ = InspectionArea::None;
        zoomRevealYear_ = false;
    }
    const std::uint32_t now = SDL_GetTicks();
    lastPlacement_ = result;
    feedbackUntil_ = now + (settings_.reduceMotion ? 480 : 800);
    aiTurnDue_ = 0;
    timelineCenter_ = std::max(0, result.timelineIndex);
    selectingTimeline_ = false;
    selectedHandIndex_ = 0;
    if (!settings_.reduceMotion) {
        const SDL_Rect discardRect{1144, 126, 112, 168};
        const SDL_Rect slotRect = timelineSlotRect(
            static_cast<int>(game_.timeline().size()), result.timelineIndex, timelineCenter_
        );
        if (result.correct) {
            const SDL_Rect targetRect = timelineCardRect(
                static_cast<int>(game_.timeline().size()), result.timelineIndex, timelineCenter_
            );
            cardFlights_.push_back({result.cardId, sourceRect, targetRect, now, 330, false});
        } else {
            cardFlights_.push_back({result.cardId, sourceRect, slotRect, now, 250, false});
            cardFlights_.push_back({result.cardId, slotRect, discardRect, now + 250, 250, false});
        }
        if (!result.correct && result.replacementCardId != 0
            && result.playerIndex >= 0 && result.playerIndex < static_cast<int>(game_.players().size())) {
            const auto& ownerHand = game_.players()[result.playerIndex].hand;
            const auto replacement = std::find(ownerHand.begin(), ownerHand.end(), result.replacementCardId);
            if (replacement != ownerHand.end()) {
                const int index = static_cast<int>(replacement - ownerHand.begin());
                const SDL_Rect deckRect{24, 126, 112, 168};
                const bool arrivesAsSelected = result.playerIndex == 0
                    && index == selectedHandIndex_ && !game_.players()[result.playerIndex].isAI;
                const SDL_Rect handRect = handCardRect(
                    static_cast<int>(ownerHand.size()), index, arrivesAsSelected
                );
                cardFlights_.push_back({result.replacementCardId, deckRect, handRect, now + 500, 250, true});
            }
        }
    }
    if (result.correct) {
        timelineHighlights_.push_back(CardHighlight{result.cardId});
    }
    if (result.replacementCardId != 0 && result.playerIndex >= 0
        && result.playerIndex < static_cast<int>(handHighlights_.size())) {
        handHighlights_[result.playerIndex].push_back(CardHighlight{result.replacementCardId});
    }
    if (result.correct) audio_.correct();
    else audio_.incorrect();
    if (sdMounted_ && !tutorialActive_ && !networkGame_) jwtl::saveGameFile(kGameSavePath, game_);
}

void App::updateTimedState() {
    const std::uint32_t now = SDL_GetTicks();
    updateCardHighlights(now);
    cardFlights_.erase(std::remove_if(cardFlights_.begin(), cardFlights_.end(), [now](const CardFlight& flight) {
        return static_cast<std::int32_t>(now - flight.beginsAt) >= static_cast<std::int32_t>(flight.duration);
    }), cardFlights_.end());
    if (feedbackUntil_ != 0 && static_cast<std::int32_t>(now - feedbackUntil_) >= 0) {
        feedbackUntil_ = 0;
        if (tutorialActive_) {
            screen_ = Screen::Game;
            selectingTimeline_ = false;
        } else if (lastPlacement_.gameOver || game_.isGameOver()) {
            finishCompletedGame();
        } else if (networkGame_) {
            screen_ = Screen::Game;
            resetGameSelection();
        } else if (game_.mode() == jwtl::GameMode::Local) {
            screen_ = Screen::PassTurn;
        } else {
            screen_ = Screen::Game;
            resetGameSelection();
            scheduleAiIfNeeded();
        }
    }

    if (
        screen_ == Screen::Game
        && zoomCardId_ == 0
        && feedbackUntil_ == 0
        && aiTurnDue_ != 0
        && static_cast<std::int32_t>(now - aiTurnDue_) >= 0
    ) {
        aiTurnDue_ = 0;
        const auto& aiHand = game_.players()[game_.currentPlayerIndex()].hand;
        const SDL_Rect aiSourceRect = handCardRect(static_cast<int>(aiHand.size()),
            static_cast<int>(aiHand.size()) / 2, false);
        processPlacement(game_.playAiTurn(), aiSourceRect);
    }
}

void App::finishCompletedGame() {
    if (tutorialActive_) {
        tutorialStep_ = jwtl::ui::TutorialStep::Complete;
        screen_ = Screen::Game;
        return;
    }
    if (!resultRecorded_ && !networkGame_) {
        jwtl::recordCompletedGame(stats_, game_, static_cast<std::int64_t>(std::time(nullptr)));
        if (sdMounted_) {
            jwtl::saveStatsFile(kStatsSavePath, stats_);
            jwtl::deleteGameFile(kGameSavePath);
        }
        resultRecorded_ = true;
    }
    if (!networkGame_) hasSavedGame_ = false;
    feedbackUntil_ = 0;
    aiTurnDue_ = 0;
    menuIndex_ = 0;
    screen_ = Screen::GameOver;
}

void App::scheduleAiIfNeeded() {
    if (
        screen_ == Screen::Game
        && !tutorialActive_
        && !game_.isGameOver()
        && game_.players()[game_.currentPlayerIndex()].isAI
    ) {
        aiTurnDue_ = SDL_GetTicks() + 900;
    }
}

void App::returnToMenu() {
    if (networkGame_ || wireless_.state() != jwtl::net::LdnWireless::State::Idle) leaveWireless();
    tutorialActive_ = false;
    tutorialWrongSlot_ = false;
    cardFlights_.clear();
    timelineHighlights_.clear();
    for (auto& highlights : handHighlights_) highlights.clear();
    tutorialStep_ = jwtl::ui::TutorialStep::ChooseCard;
    feedbackUntil_ = 0;
    aiTurnDue_ = 0;
    inspectionArea_ = InspectionArea::None;
    inspectionIndex_ = 0;
    zoomCardId_ = 0;
    zoomOrigin_ = InspectionArea::None;
    zoomPlayerIndex_ = -1;
    zoomRevealYear_ = false;
    screen_ = Screen::Menu;
    hasSavedGame_ = sdMounted_ && jwtl::fileExists(kGameSavePath);
    menuIndex_ = 0;
}

void App::saveSettings() {
    settingsSaveFailed_ = !sdMounted_ || !jwtl::saveSettingsFile(kSettingsSavePath, settings_);
}

void App::changeSetting(int direction) {
    if (direction == 0 || settingsFocus_ < 0 || settingsFocus_ > 2) return;
    if (settingsFocus_ == 0) {
        settings_.volume = std::max(0, std::min(10, settings_.volume + direction));
        audio_.setVolume(settings_.volume);
    } else if (settingsFocus_ == 1) {
        settings_.largeText = !settings_.largeText;
    } else {
        settings_.reduceMotion = !settings_.reduceMotion;
    }
    saveSettings();
}

void App::beginRematch() {
    const jwtl::GameMode mode = game_.mode();
    const jwtl::AIDifficulty difficulty = game_.difficulty();
    const std::string deckId = game_.deckId();
    const int playerCount = static_cast<int>(game_.players().size());
    std::vector<std::string> names;
    for (const auto& player : game_.players()) {
        names.push_back(player.name);
    }
    const auto seed = static_cast<std::uint32_t>(std::time(nullptr))
        ^ static_cast<std::uint32_t>(SDL_GetTicks());
    if (!game_.start(mode, deckId, playerCount, difficulty, seed)) {
        returnToMenu();
        return;
    }
    for (int index = 0; index < static_cast<int>(names.size()); ++index) {
        game_.setPlayerName(index, names[index]);
    }
    resultRecorded_ = false;
    tutorialActive_ = false;
    cardFlights_.clear();
    timelineHighlights_.clear();
    for (auto& highlights : handHighlights_) highlights.clear();
    resetGameSelection();
    screen_ = Screen::Game;
    if (sdMounted_) {
        jwtl::saveGameFile(kGameSavePath, game_);
        hasSavedGame_ = true;
    }
}

}  // namespace

int main(int, char**) {
    App app;
    if (!app.initialize()) {
        app.shutdown();
        return 1;
    }
    app.run();
    app.shutdown();
    return 0;
}
