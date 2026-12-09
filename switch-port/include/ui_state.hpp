#pragma once

#include <algorithm>

namespace jwtl::ui {

enum class TutorialStep {
    ChooseCard,
    PlaceCard,
    InspectTimeline,
    Complete,
};

enum class TutorialAction {
    SelectCard,
    PlaceCorrectly,
    InspectTimeline,
};

inline int boundedCollectionIndex(int current, int delta, int count) {
    if (count <= 0) return -1;
    return std::max(0, std::min(count - 1, current + delta));
}

inline TutorialStep advanceTutorial(TutorialStep step, TutorialAction action) {
    if (step == TutorialStep::ChooseCard && action == TutorialAction::SelectCard) {
        return TutorialStep::PlaceCard;
    }
    if (step == TutorialStep::PlaceCard && action == TutorialAction::PlaceCorrectly) {
        return TutorialStep::InspectTimeline;
    }
    if (step == TutorialStep::InspectTimeline && action == TutorialAction::InspectTimeline) {
        return TutorialStep::Complete;
    }
    return step;
}

}  // namespace jwtl::ui
