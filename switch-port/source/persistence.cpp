#include "persistence.hpp"

#include <algorithm>
#include <cstdio>
#include <fstream>
#include <string>

#ifdef __SWITCH__
#include <switch.h>
#endif

namespace jwtl {
namespace {

void commitStorage() {
#ifdef __SWITCH__
    fsdevCommitDevice("sdmc");
#endif
}

bool parseSettingsFile(const std::string& path, UserSettings& settings) {
    std::ifstream input(path);
    std::string header;
    UserSettings loaded;
    int largeText = 0;
    int reduceMotion = 0;
    if (!(input >> header) || header != "JWTL_SETTINGS_V1") return false;
    if (!(input >> loaded.volume >> largeText >> reduceMotion)) return false;
    if (loaded.volume < 0 || loaded.volume > 10
        || (largeText != 0 && largeText != 1)
        || (reduceMotion != 0 && reduceMotion != 1)) return false;
    loaded.largeText = largeText != 0;
    loaded.reduceMotion = reduceMotion != 0;
    settings = loaded;
    return true;
}

bool readableFileExists(const std::string& path) {
    std::ifstream input(path);
    return static_cast<bool>(input);
}

}  // namespace

double PersistentStats::accuracy() const {
    if (totalCardsPlaced <= 0) {
        return 0.0;
    }
    return static_cast<double>(correctPlacements) * 100.0
        / static_cast<double>(totalCardsPlaced);
}

bool loadStatsFile(const std::string& path, PersistentStats& stats) {
    std::ifstream input(path);
    std::string header;
    PersistentStats loaded;
    if (!(input >> header) || header != "JWTL_STATS_V1") {
        return false;
    }
    if (!(
        input
        >> loaded.gamesPlayed
        >> loaded.gamesWon
        >> loaded.gamesLost
        >> loaded.totalCardsPlaced
        >> loaded.correctPlacements
        >> loaded.incorrectPlacements
        >> loaded.longestWinStreak
        >> loaded.currentWinStreak
        >> loaded.fastestWinSeconds
        >> loaded.totalPlaySeconds
    )) {
        return false;
    }

    if (
        loaded.gamesPlayed < 0
        || loaded.gamesWon < 0
        || loaded.gamesLost < 0
        || loaded.gamesWon + loaded.gamesLost != loaded.gamesPlayed
        || loaded.totalCardsPlaced < 0
        || loaded.correctPlacements < 0
        || loaded.incorrectPlacements < 0
        || loaded.correctPlacements + loaded.incorrectPlacements != loaded.totalCardsPlaced
        || loaded.longestWinStreak < 0
        || loaded.currentWinStreak < 0
        || loaded.fastestWinSeconds < -1
        || loaded.totalPlaySeconds < 0
    ) {
        return false;
    }

    stats = loaded;
    return true;
}

bool saveStatsFile(const std::string& path, const PersistentStats& stats) {
    const std::string temporaryPath = path + ".tmp";
    std::ofstream output(temporaryPath, std::ios::trunc);
    if (!output) {
        return false;
    }
    output
        << "JWTL_STATS_V1\n"
        << stats.gamesPlayed << ' '
        << stats.gamesWon << ' '
        << stats.gamesLost << ' '
        << stats.totalCardsPlaced << ' '
        << stats.correctPlacements << ' '
        << stats.incorrectPlacements << ' '
        << stats.longestWinStreak << ' '
        << stats.currentWinStreak << ' '
        << stats.fastestWinSeconds << ' '
        << stats.totalPlaySeconds << '\n';
    output.close();
    if (!output) {
        std::remove(temporaryPath.c_str());
        return false;
    }
    std::remove(path.c_str());
    if (std::rename(temporaryPath.c_str(), path.c_str()) != 0) {
        std::remove(temporaryPath.c_str());
        return false;
    }
    commitStorage();
    return true;
}

void recordCompletedGame(PersistentStats& stats, const Game& game, std::int64_t endedAtUnix) {
    if (game.isStudyMode() || !game.isGameOver()) {
        return;
    }

    const bool playerWon = game.winnerIndex() == 0;
    ++stats.gamesPlayed;
    if (playerWon) {
        ++stats.gamesWon;
        ++stats.currentWinStreak;
        stats.longestWinStreak = std::max(stats.longestWinStreak, stats.currentWinStreak);
    } else {
        ++stats.gamesLost;
        stats.currentWinStreak = 0;
    }

    stats.totalCardsPlaced += game.sessionPlacements();
    stats.correctPlacements += game.sessionCorrect();
    stats.incorrectPlacements += game.sessionIncorrect();

    const std::int64_t duration = std::max<std::int64_t>(0, endedAtUnix - game.sessionStartUnix());
    stats.totalPlaySeconds += duration;
    if (playerWon && (stats.fastestWinSeconds < 0 || duration < stats.fastestWinSeconds)) {
        stats.fastestWinSeconds = duration;
    }
}

bool loadGameFile(const std::string& path, Game& game) {
    std::ifstream input(path);
    return input && game.load(input);
}

bool saveGameFile(const std::string& path, const Game& game) {
    const std::string temporaryPath = path + ".tmp";
    std::ofstream output(temporaryPath, std::ios::trunc);
    if (!output || !game.save(output)) {
        std::remove(temporaryPath.c_str());
        return false;
    }
    output.close();
    if (!output) {
        std::remove(temporaryPath.c_str());
        return false;
    }
    std::remove(path.c_str());
    if (std::rename(temporaryPath.c_str(), path.c_str()) != 0) {
        std::remove(temporaryPath.c_str());
        return false;
    }
    commitStorage();
    return true;
}

bool deleteGameFile(const std::string& path) {
    if (!fileExists(path)) {
        return true;
    }
    if (std::remove(path.c_str()) != 0) {
        return false;
    }
    commitStorage();
    return true;
}

bool fileExists(const std::string& path) {
    std::ifstream input(path);
    return static_cast<bool>(input);
}

bool loadSettingsFile(const std::string& path, UserSettings& settings) {
    if (parseSettingsFile(path, settings)) return true;
    if (parseSettingsFile(path + ".bak", settings)) return true;
    return parseSettingsFile(path + ".bak.prev", settings);
}

bool saveSettingsFile(const std::string& path, const UserSettings& settings) {
    if (settings.volume < 0 || settings.volume > 10) {
        return false;
    }
    const std::string temporaryPath = path + ".tmp";
    std::ofstream output(temporaryPath, std::ios::trunc);
    if (!output) {
        return false;
    }
    output << "JWTL_SETTINGS_V1\n" << settings.volume << ' '
        << (settings.largeText ? 1 : 0) << ' '
        << (settings.reduceMotion ? 1 : 0) << '\n';
    output.close();
    if (!output) {
        std::remove(temporaryPath.c_str());
        return false;
    }
    const std::string backupPath = path + ".bak";
    const std::string previousBackupPath = backupPath + ".prev";
    const bool hasPrimary = readableFileExists(path);
    const bool hasBackup = readableFileExists(backupPath);
    UserSettings primarySettings;
    UserSettings backupSettings;
    const bool primaryValid = parseSettingsFile(path, primarySettings);
    const bool backupValid = parseSettingsFile(backupPath, backupSettings);
    bool movedGoodBackup = false;

    if (hasBackup) {
        if (!primaryValid && backupValid) {
            if (readableFileExists(previousBackupPath)
                && std::remove(previousBackupPath.c_str()) != 0) {
                std::remove(temporaryPath.c_str());
                return false;
            }
            if (std::rename(backupPath.c_str(), previousBackupPath.c_str()) != 0) {
                std::remove(temporaryPath.c_str());
                return false;
            }
            movedGoodBackup = true;
        } else if (std::remove(backupPath.c_str()) != 0) {
            std::remove(temporaryPath.c_str());
            return false;
        }
    }

    if (hasPrimary) {
        if (std::rename(path.c_str(), backupPath.c_str()) != 0) {
            if (movedGoodBackup) std::rename(previousBackupPath.c_str(), backupPath.c_str());
            std::remove(temporaryPath.c_str());
            return false;
        }
        commitStorage();
    }
    if (std::rename(temporaryPath.c_str(), path.c_str()) != 0) {
        if (hasPrimary) {
            if (std::rename(backupPath.c_str(), path.c_str()) == 0) commitStorage();
        }
        if (movedGoodBackup) std::rename(previousBackupPath.c_str(), backupPath.c_str());
        std::remove(temporaryPath.c_str());
        return false;
    }
    commitStorage();
    if (readableFileExists(backupPath)) std::remove(backupPath.c_str());
    if (readableFileExists(previousBackupPath)) std::remove(previousBackupPath.c_str());
    commitStorage();
    return true;
}

}  // namespace jwtl
