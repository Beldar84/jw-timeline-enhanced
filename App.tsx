
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { GamePhase, Card as CardType, Player, GameState, OnlineGamePhase, AIDifficulty, AI_DIFFICULTIES } from './types';
import { deckService } from './services/deckService';
import { statsService, PlayerStats, Achievement } from './services/statsService';
import { leaderboardService } from './services/leaderboardService';
import { profileService } from './services/profileService';
import { LOGO_URL, CARD_BACK_URL } from './data/cards';
import { shuffleArray } from './utils/shuffle';
import GameSetup from './components/GameSetup';
import GameBoard from './components/GameBoard';
import GameOver from './components/GameOver';
import MainMenuEnhanced from './components/MainMenuEnhanced';
import TurnTransition from './components/TurnTransition';
import FeedbackMessage from './components/FeedbackMessage';
import AISetup from './components/AISetup';
import OnlineSetup from './components/OnlineSetup';
import OnlineLobby from './components/OnlineLobby';
import StatsPanel from './components/StatsPanel';
import Tutorial from './components/Tutorial';
import AchievementNotification from './components/AchievementNotification';
import SoundControls from './components/SoundControls';
import ProfilePanel from './components/ProfilePanel';
import LeaderboardPanel from './components/LeaderboardPanel';
import AuthPanel from './components/AuthPanel';
import FriendsPanel from './components/FriendsPanel';
import GameInvitationsPanel from './components/GameInvitationsPanel';
import TurnBasedGamesPanel from './components/TurnBasedGamesPanel';
import DlcPanel from './components/DlcPanel';
// Carga las expansiones (DLC) activas en el mazo antes de la primera partida
import './services/dlcService';
import { gameService } from './services/gameService';
import { firebaseService, TurnBasedGame } from './services/firebaseService';
import { soundService } from './services/soundService';
import { gameStateService } from './services/gameStateService';
import { canPlaceCard, getValidTimelineMoves } from './utils/timelineRules';
import { drawReplacementCard } from './utils/drawReplacementCard';
import AnimationLayerEnhanced, { AnimationInfo } from './components/AnimationLayerEnhanced';

const ACTIVE_DECK_ID = 'complete';
const BIBLICAL_AI_NAMES = [
  'David', 'Abigail', 'Ruth', 'Pablo', 'Sara', 'Abraham', 'Moisés', 'María',
  'José', 'Rebeca', 'Isaac', 'Raquel', 'Jacob', 'Lea', 'Samuel', 'Ana'
] as const;

// Register Service Worker for offline support
// Las imágenes de cartas NO se pre-descargan: el SW las cachea bajo demanda
// (cache-first) la primera vez que cada una aparece en pantalla, así la primera
// carga es ligera y cada imagen queda como recurso local tras verse una vez.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('SW registered:', registration.scope);
      })
      .catch((error) => {
        console.log('SW registration failed:', error);
      });
  });
}

interface PlayerStatusProps {
  players: Player[];
  currentPlayerId: string;
  discardPileCount: number;
  isStudyMode?: boolean;
}

const PlayerStatus: React.FC<PlayerStatusProps> = ({ players, currentPlayerId, discardPileCount, isStudyMode }) => {
  return (
    <div className="absolute top-2 left-2 md:top-4 md:left-4 bg-black/50 p-2 md:p-3 rounded-lg z-10">
      <h3 className="text-base md:text-lg font-bold text-yellow-200 mb-2">Jugadores</h3>
      {isStudyMode && (
        <div className="mb-2 px-2 py-1 bg-green-600/30 rounded text-xs text-green-300 flex items-center gap-1">
          📚 Modo Estudio
        </div>
      )}
      <ul className="space-y-1">
        {players.map(player => (
          <li key={player.id} className={`text-sm md:text-base transition-colors ${player.id === currentPlayerId ? 'text-yellow-300 font-bold' : 'text-white'}`}>
            {player.name}: {player.hand.length} {player.hand.length === 1 ? 'carta' : 'cartas'}
          </li>
        ))}
      </ul>
      <div className="mt-2 pt-2 border-t border-gray-600">
        <p className={`text-sm md:text-base text-white`}>
          Descartes: {discardPileCount} {discardPileCount === 1 ? 'carta' : 'cartas'}
        </p>
      </div>
    </div>
  );
};

const AppEnhanced: React.FC = () => {
  const [gamePhase, setGamePhase] = useState<GamePhase>(GamePhase.MENU);
  const [gameMode, setGameMode] = useState<'local' | 'ai' | 'online' | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(ACTIVE_DECK_ID);

  // AI and Study Mode settings
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('normal');
  const [isStudyMode, setIsStudyMode] = useState(false);

  const [players, setPlayers] = useState<Player[]>([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [timeline, setTimeline] = useState<CardType[]>([]);
  const [deck, setDeck] = useState<CardType[]>([]);
  const [discardPile, setDiscardPile] = useState<CardType[]>([]);
  const [winner, setWinner] = useState<Player | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [revealedAICard, setRevealedAICard] = useState<CardType | null>(null);
  const [isAITurnMessageVisible, setIsAITurnMessageVisible] = useState(false);

  const [animation, setAnimation] = useState<AnimationInfo | null>(null);
  const [hidingCardId, setHidingCardId] = useState<number | null>(null);
  const [highlightedTimelineCardId, setHighlightedTimelineCardId] = useState<number | null>(null);
  const [highlightedHandCardId, setHighlightedHandCardId] = useState<number | null>(null);
  const [aiMove, setAiMove] = useState<{ card: CardType; timelineIndex: number } | null>(null);

  const [onlineGameState, setOnlineGameState] = useState<GameState | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const localPlayer = useMemo(() => onlineGameState?.players.find(p => p.id === localPlayerId) || null, [onlineGameState, localPlayerId]);
  const [selectedTurnBasedGameId, setSelectedTurnBasedGameId] = useState<string | null>(null);
  const [turnBasedGame, setTurnBasedGame] = useState<TurnBasedGame | null>(null);

  // Enhanced features state
  const [showStats, setShowStats] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showSoundSettings, setShowSoundSettings] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [showTurnBasedGames, setShowTurnBasedGames] = useState(false);
  const [showDlc, setShowDlc] = useState(false);
  const [isRegisteredUser, setIsRegisteredUser] = useState(firebaseService.isRegisteredUser());
  const [newAchievement, setNewAchievement] = useState<Achievement | null>(null);
  const [stats, setStats] = useState<PlayerStats>(statsService.loadStats());
  const pendingTimeoutsRef = useRef<Set<number>>(new Set());
  const processedOnlineMoveIdRef = useRef<number | null>(null);

  const scheduleTimeout = useCallback((callback: () => void, delay: number): number => {
    const timeoutId = window.setTimeout(() => {
      pendingTimeoutsRef.current.delete(timeoutId);
      callback();
    }, delay);
    pendingTimeoutsRef.current.add(timeoutId);
    return timeoutId;
  }, []);

  const clearPendingTimeouts = useCallback(() => {
    pendingTimeoutsRef.current.forEach(timeoutId => window.clearTimeout(timeoutId));
    pendingTimeoutsRef.current.clear();
  }, []);

  useEffect(() => clearPendingTimeouts, [clearPendingTimeouts]);

  // Load saved game state on mount
  useEffect(() => {
    const savedState = gameStateService.loadGameState();
    if (savedState) {
      // Restore the game state
      setGamePhase(savedState.gamePhase);
      setGameMode(savedState.gameMode);
      setPlayers(savedState.players);
      setCurrentPlayerIndex(savedState.currentPlayerIndex);
      setTimeline(savedState.timeline);
      setDeck(savedState.deck);
      setDiscardPile(savedState.discardPile);
      setSelectedDeckId(savedState.selectedDeckId);
      setAiDifficulty(savedState.aiDifficulty);
      setIsStudyMode(savedState.isStudyMode);
      setMessage(`Es el turno de ${savedState.players[savedState.currentPlayerIndex].name}.`);
      statsService.restoreSession(
        savedState.statsSession,
        savedState.selectedDeckId,
        savedState.isStudyMode
      );
    }
  }, []);

  // Save game state when it changes during play
  useEffect(() => {
    if (gamePhase === GamePhase.PLAYING && gameMode && gameMode !== 'online' && players.length > 0) {
      gameStateService.saveGameState({
        gamePhase,
        gameMode,
        players,
        currentPlayerIndex,
        timeline,
        deck,
        discardPile,
        selectedDeckId,
        aiDifficulty,
        isStudyMode,
        statsSession: statsService.getCurrentSession(),
      });
    }
    // Clear saved state when game ends
    if (gamePhase === GamePhase.GAME_OVER || gamePhase === GamePhase.MENU) {
      gameStateService.clearGameState();
    }
  }, [gamePhase, gameMode, players, currentPlayerIndex, timeline, deck, discardPile, selectedDeckId, aiDifficulty, isStudyMode]);

  const currentPlayer = useMemo(() => {
    if (gameMode === 'online' && onlineGameState) {
      return onlineGameState.players[onlineGameState.currentPlayerIndex];
    }
    return players[currentPlayerIndex];
  }, [players, currentPlayerIndex, gameMode, onlineGameState]);

  const handleNextTurn = useCallback(() => {
    setIsAITurnMessageVisible(false);
    const nextPlayerIndex = (currentPlayerIndex + 1) % players.length;
    const nextPlayer = players[nextPlayerIndex];

    setCurrentPlayerIndex(nextPlayerIndex);
    setMessage(`Es el turno de ${nextPlayer.name}.`);

    if (gameMode === 'local' && !nextPlayer.isAI) {
      scheduleTimeout(() => {
        setGamePhase(GamePhase.TRANSITION);
      }, 1500);
    }
  }, [currentPlayerIndex, players, gameMode, scheduleTimeout]);

  const finishLocalGame = (winningPlayer: Player, finalTimelineLength: number = timeline.length) => {
    setWinner(winningPlayer);
    setGamePhase(GamePhase.GAME_OVER);
    soundService.playWin();

    const playerWon = winningPlayer.id === players[0]?.id;
    const updatedStats = statsService.endSession(playerWon);
    const completedSession = statsService.getLastCompletedSession();
    setStats(updatedStats);

    if (!isStudyMode) {
      leaderboardService.recordGameResult(
        playerWon,
        completedSession?.cardsPlaced || 0,
        completedSession?.correctPlacements || 0
      );

      if (firebaseService.isSignedIn()) {
        const profile = profileService.getProfile();
        const playerName = profile?.name || players[0]?.name || 'Jugador';
        const onlineStats = {
          totalWins: updatedStats.gamesWon,
          totalGames: updatedStats.gamesPlayed,
          totalPlacements: updatedStats.totalCardsPlaced,
          correctPlacements: updatedStats.correctPlacements,
          bestStreak: updatedStats.longestWinStreak,
          currentStreak: updatedStats.currentWinStreak,
        };
        const durationSeconds = completedSession?.startTime && completedSession?.endTime
          ? Math.round((completedSession.endTime - completedSession.startTime) / 1000)
          : null;

        void Promise.all([
          firebaseService.syncStats(onlineStats, playerName),
          firebaseService.recordGameHistory({
            playerIds: [],
            players: players.map(player => ({ id: player.id, name: player.name })),
            mode: gameMode === 'ai' ? 'ai' : 'local',
            result: playerWon ? 'win' : 'loss',
            winnerId: winningPlayer.id,
            winnerName: winningPlayer.name,
            deckId: selectedDeckId,
            durationSeconds,
            cardsPlaced: completedSession?.cardsPlaced || 0,
            correctPlacements: completedSession?.correctPlacements || 0,
            incorrectPlacements: completedSession?.incorrectPlacements || 0,
            timelineLength: finalTimelineLength,
            moveCount: completedSession?.cardsPlaced || 0,
          })
        ]).catch(error => {
          console.error('[Firebase] Sync completed game error:', error);
        });
      }

      const newlyUnlocked = updatedStats.achievements.find(
        a => a.unlockedAt && (!stats.achievements.find(sa => sa.id === a.id)?.unlockedAt)
      );
      if (newlyUnlocked) {
        setNewAchievement(newlyUnlocked);
      }
    }
  };

  const handlePlacementResult = (player: Player, card: CardType, isCorrect: boolean, timelineIndex: number) => {
    // Local stats belong to the primary player profile, not to AI or other local players.
    if (!isStudyMode && player.id === players[0]?.id) {
      statsService.recordPlacement(isCorrect);
    }

    const newHand = player.hand.filter(c => c.id !== card.id);

    if (isCorrect) {
        soundService.playCorrect();
        const newTimeline = [...timeline];
        newTimeline.splice(timelineIndex, 0, card);
        setTimeline(newTimeline);
        setHighlightedTimelineCardId(card.id);
        scheduleTimeout(() => {
          setHighlightedTimelineCardId(current => current === card.id ? null : current);
        }, 2000);
        setPlayers(players.map(p => p.id === player.id ? { ...p, hand: newHand } : p));

        if (newHand.length === 0) {
            finishLocalGame(player, newTimeline.length);
        } else {
            handleNextTurn();
        }
    } else {
        soundService.playIncorrect();
        const newDiscard = [card, ...discardPile];

        // In study mode, don't draw a new card (no penalty)
        if (isStudyMode) {
          setDiscardPile(newDiscard);
          setPlayers(players.map(p => p.id === player.id ? { ...p, hand: newHand } : p));
          if (newHand.length === 0) {
            finishLocalGame(player);
          } else {
            handleNextTurn();
          }
          return;
        }

        const replacementDraw = drawReplacementCard(deck, newDiscard);
        const drawnCard = replacementDraw.drawnCard;

        if (drawnCard) {
            setDeck(replacementDraw.deck);
            setDiscardPile(replacementDraw.discardPile);
            const handWithDrawnCard = [...newHand, drawnCard];
            setPlayers(players.map(p => p.id === player.id ? { ...p, hand: handWithDrawnCard } : p));

            const finishDraw = () => {
              if (player.isAI) {
                handleNextTurn();
                return;
              }
              setHighlightedHandCardId(drawnCard.id);
              scheduleTimeout(() => {
                setHighlightedHandCardId(current => current === drawnCard.id ? null : current);
                handleNextTurn();
              }, 2000);
            };

            const deckEl = document.getElementById('deck-container');
            const handEl = document.getElementById(player.isAI ? 'ai-hand-container' : 'player-hand-container');
            if (deckEl && handEl) {
                const fromRect = deckEl.getBoundingClientRect();
                const toRect = handEl.getBoundingClientRect();
                setAnimation({
                    key: Date.now() + 1,
                    card: { ...drawnCard, imageUrl: CARD_BACK_URL },
                    fromRect,
                    toRect: new DOMRect(
                        toRect.right - fromRect.width - 16,
                        toRect.top,
                        fromRect.width,
                        fromRect.height
                    ),
                    type: 'draw',
                    onComplete: () => {
                        setAnimation(null);
                        finishDraw();
                    },
                });
            } else {
                finishDraw();
            }
        } else {
            // Defensive fallback: never turn a failed placement into a win.
            setDiscardPile(discardPile);
            setPlayers(players.map(p => p.id === player.id ? { ...p, hand: [...newHand, card] } : p));
            handleNextTurn();
        }
    }
  };

  const handleAttemptPlaceCard = (
    card: CardType,
    timelineIndex: number,
    cardEl: HTMLElement,
    slotEl: HTMLElement,
    discardEl: HTMLElement
  ) => {
    if (animation) return;
    if (!Number.isInteger(timelineIndex) || timelineIndex < 0 || timelineIndex > timeline.length) return;

    const isCorrect = canPlaceCard(card, timeline, timelineIndex);

    setFeedback(isCorrect ? 'correct' : 'incorrect');
    scheduleTimeout(() => setFeedback(null), 2000);

    const fromRect = cardEl.getBoundingClientRect();
    const toRect = isCorrect ? slotEl.getBoundingClientRect() : discardEl.getBoundingClientRect();

    setHidingCardId(card.id);

    const onPlacementComplete = () => {
      setHidingCardId(null);
      handlePlacementResult(currentPlayer, card, isCorrect, timelineIndex);
    };

    setAnimation({
      key: Date.now(),
      card: card,
      fromRect: fromRect,
      toRect: toRect,
      type: isCorrect ? 'placement' : 'discard',
      onComplete: () => {
        setAnimation(null);
        onPlacementComplete();
      }
    });
  };

  const decideAIMove = (): { card: CardType; timelineIndex: number } | null => {
    if (!currentPlayer || !currentPlayer.isAI || currentPlayer.hand.length === 0) return null;

    const aiPlayer = currentPlayer;
    const correctMoves = getValidTimelineMoves(aiPlayer.hand, timeline);

    // Get error rate from difficulty setting
    const difficultyConfig = AI_DIFFICULTIES.find(d => d.id === aiDifficulty);
    const errorRate = difficultyConfig?.errorRate ?? 0.3;
    const shouldMakeMistake = Math.random() < errorRate;

    if (correctMoves.length > 0 && !shouldMakeMistake) {
        return correctMoves[Math.floor(Math.random() * correctMoves.length)];
    } else {
        const randomCard = aiPlayer.hand[Math.floor(Math.random() * aiPlayer.hand.length)];
        const randomTimelineIndex = Math.floor(Math.random() * (timeline.length + 1));
        return { card: randomCard, timelineIndex: randomTimelineIndex };
    }
  };

  const handleAITurn = () => {
    setMessage(`Turno de ${currentPlayer.name}...`);
    setIsAITurnMessageVisible(true);

    scheduleTimeout(() => {
      const move = decideAIMove();
      if (!move) return;

      setRevealedAICard(move.card);
      setIsAITurnMessageVisible(false);
      soundService.playClick();

      scheduleTimeout(() => {
          setRevealedAICard(null);
          setAiMove(move);
      }, 1500);
    }, 1000);
  };

  useEffect(() => {
    // Solo en modo local/IA: en partidas online los turnos de la IA los gestiona
    // gameService en el cliente anfitrión. Sin este guard, el overlay "Turno de
    // la IA" se disparaba también online y se quedaba pegado en pantalla.
    if (gameMode !== 'online' && gamePhase === GamePhase.PLAYING && currentPlayer?.isAI && !winner && !animation && !aiMove && !revealedAICard) {
      handleAITurn();
    }
  }, [gamePhase, gameMode, currentPlayer, winner, animation, aiMove, revealedAICard]);

  useEffect(() => {
    if (!aiMove || animation || gameMode === 'online') return;

    const { card, timelineIndex } = aiMove;
    const aiHandEl = document.getElementById('ai-hand-container');
    const deckEl = document.getElementById('deck-container');

    if (!aiHandEl || !deckEl) {
        setAiMove(null);
        return;
    }

    const handRect = aiHandEl.getBoundingClientRect();
    const cardRect = deckEl.getBoundingClientRect();

    const fromRect = new DOMRect(
      handRect.left + (handRect.width / 2) - (cardRect.width / 2),
      handRect.top,
      cardRect.width,
      cardRect.height
    );

    const isCorrect = canPlaceCard(card, timeline, timelineIndex);

    setFeedback(isCorrect ? 'correct' : 'incorrect');
    scheduleTimeout(() => setFeedback(null), 2000);

    const targetElId = isCorrect ? `timeline-slot-${timelineIndex}` : 'discard-pile-container';
    const targetEl = document.getElementById(targetElId);

    if (!targetEl) {
        setAiMove(null);
        return;
    }
    const toRect = targetEl.getBoundingClientRect();

    setAnimation({
        key: Date.now(),
        card,
        fromRect,
        toRect,
        type: isCorrect ? 'placement' : 'discard',
        onComplete: () => {
            setAnimation(null);
            handlePlacementResult(currentPlayer, card, isCorrect, timelineIndex);
        }
    });
    setAiMove(null);
  }, [aiMove, animation, timeline, currentPlayer]);

  const startGame = (
    playerNames: string[],
    withAI: boolean,
    difficulty?: AIDifficulty,
    studyMode?: boolean,
    deckId: string = ACTIVE_DECK_ID
  ) => {
    const selectedDeck = deckService.getDeckById(deckId);
    if (!selectedDeck) return;

    // Set game options
    if (difficulty) setAiDifficulty(difficulty);
    if (studyMode !== undefined) setIsStudyMode(studyMode);

    const shuffledDeck = shuffleArray(selectedDeck.cards);
    const initialTimelineCard = shuffledDeck.pop();
    if (!initialTimelineCard) return;

    const newPlayers: Player[] = playerNames.map((name, index) => ({
      id: `player-${index}-${Date.now()}`,
      name,
      hand: [],
      isAI: withAI && index > 0,
    }));

    const initialHandSize = deckService.getInitialHandSize(deckId, newPlayers.length);
    if (initialHandSize === 0) return;

    for (let i = 0; i < initialHandSize; i++) {
      for (const player of newPlayers) {
        const card = shuffledDeck.pop();
        if (card) player.hand.push(card);
      }
    }

    setPlayers(newPlayers);
    setDeck(shuffledDeck);
    setTimeline([initialTimelineCard]);
    setDiscardPile([]);
    setCurrentPlayerIndex(0);
    setWinner(null);
    setMessage(`Es el turno de ${newPlayers[0].name}.`);
    setGamePhase(GamePhase.PLAYING);

    // Start stats session
    statsService.startSession(deckId, studyMode);
  };

  const handleSelectMode = (mode: 'local' | 'ai' | 'online' | 'study') => {
    setSelectedDeckId(ACTIVE_DECK_ID);

    if (mode === 'study') {
      setGameMode('ai');
      setIsStudyMode(true);
      const profile = profileService.getProfile();
      const playerName = profile?.name || 'Estudiante';
      const aiName = BIBLICAL_AI_NAMES[Math.floor(Math.random() * BIBLICAL_AI_NAMES.length)];
      scheduleTimeout(() => {
        startGame([playerName, aiName], true, 'easy', true, ACTIVE_DECK_ID);
      }, 100);
      return;
    }

    setGameMode(mode);
    setIsStudyMode(false);
    setGamePhase(GamePhase.SETUP);
  };

  const handleStartLocalGame = (playerNames: string[]) => {
    startGame(playerNames, false, undefined, undefined, ACTIVE_DECK_ID);
  };

  const handleStartAIGame = (playerNames: string[], difficulty: AIDifficulty, studyMode: boolean) => {
    startGame(playerNames, true, difficulty, studyMode, ACTIVE_DECK_ID);
  };

  const handleRestart = () => {
    clearPendingTimeouts();
    // Disconnect for online cleanup
    gameService.disconnect();
    statsService.cancelSession();
    // Clear local state
    setOnlineGameState(null);
    setLocalPlayerId(null);
    setSelectedTurnBasedGameId(null);
    setTurnBasedGame(null);
    setGameMode(null);
    setPlayers([]);
    setTimeline([]);
    setDeck([]);
    setDiscardPile([]);
    setCurrentPlayerIndex(0);
    setWinner(null);
    setMessage(null);
    setFeedback(null);
    setRevealedAICard(null);
    setIsAITurnMessageVisible(false);
    setAnimation(null);
    setHidingCardId(null);
    setHighlightedTimelineCardId(null);
    setHighlightedHandCardId(null);
    setAiMove(null);
    processedOnlineMoveIdRef.current = null;
    setIsStudyMode(false);
    setAiDifficulty('normal');
    setSelectedDeckId(ACTIVE_DECK_ID);
    // Return to menu
    setGamePhase(GamePhase.MENU);
    setStats(statsService.loadStats());
  };

  const handleExitGame = () => {
    if (gameMode === 'online' && onlineGameState) {
      gameService.disconnect();
    }
    handleRestart();
  };

  // ==================== REVANCHA ====================
  // Online: crea una sala nueva e invita a los demás jugadores humanos.
  // Local/IA: repite la partida con la misma configuración.
  const [rematchBusy, setRematchBusy] = useState(false);

  const handleRematch = async () => {
    if (gameMode === 'online' && onlineGameState) {
      if (rematchBusy) return;
      setRematchBusy(true);
      const myId = firebaseService.getCurrentUserId();
      const opponents = onlineGameState.players.filter(p => p.id !== myId && !p.isAI);
      const playerName = profileService.getProfile()?.name || 'Jugador';
      try {
        gameService.disconnect();
        // Limpia el estado de la partida terminada para que el lobby no
        // muestre la sala antigua mientras llega el snapshot de la nueva.
        setOnlineGameState(null);
        const result = await gameService.createGame(playerName);
        let sent = 0;
        for (const opponent of opponents) {
          const ok = await firebaseService.sendGameInvitation(opponent.id, result.gameId, 'realtime');
          if (ok) sent++;
        }
        setLocalPlayerId(result.playerId);
        gameService.subscribeToGame(result.gameId, setOnlineGameState);
        setMessage(sent > 0
          ? 'Invitación de revancha enviada. Esperando a los jugadores…'
          : 'Sala creada. No se pudo invitar automáticamente (solo entre amigos); comparte el código.');
        setGamePhase(GamePhase.LOBBY);
      } catch (error) {
        console.error('[App] Error al crear la revancha:', error);
        handleRestart();
      } finally {
        setRematchBusy(false);
      }
      return;
    }

    // Local / IA: misma configuración, mazo nuevo barajado
    const names = players.map(p => p.name);
    if (gameMode === 'ai') {
      handleStartAIGame(names, aiDifficulty, isStudyMode);
    } else {
      handleStartLocalGame(names);
    }
  };

  const handleJoinLobby = async (playerName: string, gameId?: string) => {
    setLocalPlayerId(null);
    if (gameId) {
        const result = await gameService.joinGame(gameId, playerName);
        if (result.success && result.playerId) {
            setLocalPlayerId(result.playerId);
            gameService.subscribeToGame(gameId, setOnlineGameState);
            setGamePhase(GamePhase.LOBBY);
        } else {
            throw new Error(result.error || "Failed to join");
        }
    } else {
        const result = await gameService.createGame(playerName);
        setLocalPlayerId(result.playerId);
        gameId = result.gameId;
        gameService.subscribeToGame(gameId, setOnlineGameState);
        setGamePhase(GamePhase.LOBBY);
    }
  };

  const handleStartOnlineGame = (gameId: string) => {
    if (localPlayerId) gameService.startGame(gameId, localPlayerId);
  }

  const handleAddBotOnline = (gameId: string) => {
    if (localPlayerId) gameService.addBot(gameId, localPlayerId);
  }

  const handlePlaceCardOnline = (card: CardType, timelineIndex: number) => {
    if (onlineGameState && localPlayerId) {
      // Registrar la jugada en las estadísticas locales (sabemos si es correcta
      // comparando contra el timeline actual, igual que hará el gameService)
      statsService.recordPlacement(canPlaceCard(card, onlineGameState.timeline, timelineIndex));
      gameService.placeCard(onlineGameState.id, localPlayerId, card.id, timelineIndex);
    }
  }

  useEffect(() => {
    if(onlineGameState?.phase === OnlineGamePhase.PLAYING) setGamePhase(GamePhase.PLAYING);
    if(onlineGameState?.phase === OnlineGamePhase.GAME_OVER) setGamePhase(GamePhase.GAME_OVER);
  }, [onlineGameState?.phase])

  // Cada jugada en tiempo real lleva un resultado mínimo compartido. Así todos
  // los clientes muestran el mismo feedback y enfocan la carta afectada.
  useEffect(() => {
    const move = onlineGameState?.lastMove;
    if (gameMode !== 'online' || !move || processedOnlineMoveIdRef.current === move.id) return;
    processedOnlineMoveIdRef.current = move.id;

    setFeedback(move.isCorrect ? 'correct' : 'incorrect');
    scheduleTimeout(() => setFeedback(null), 2000);

    if (move.isCorrect) {
      setHighlightedTimelineCardId(move.cardId);
      scheduleTimeout(() => {
        setHighlightedTimelineCardId(current => current === move.cardId ? null : current);
      }, 2000);
    } else if (move.playerId === localPlayerId && move.replacementCardId != null) {
      setHighlightedHandCardId(move.replacementCardId);
      scheduleTimeout(() => {
        setHighlightedHandCardId(current => current === move.replacementCardId ? null : current);
      }, 2000);
    }
  }, [gameMode, onlineGameState?.lastMove?.id, localPlayerId, scheduleTimeout]);

  // ==================== ESTADÍSTICAS DE PARTIDAS ONLINE ====================
  // Antes las partidas online no registraban nada: statsService solo funciona
  // con sesiones y nadie las iniciaba/cerraba en modo online.
  const onlineStatsGameIdRef = useRef<string | null>(null);
  const onlineRecordedGameIdRef = useRef<string | null>(null);

  // Iniciar sesión de estadísticas cuando empieza la partida online
  useEffect(() => {
    if (gameMode !== 'online' || !onlineGameState) return;
    if (onlineGameState.phase === OnlineGamePhase.PLAYING && onlineStatsGameIdRef.current !== onlineGameState.id) {
      onlineStatsGameIdRef.current = onlineGameState.id;
      statsService.startSession('complete');
    }
  }, [gameMode, onlineGameState?.phase, onlineGameState?.id]);

  // Cerrar sesión de estadísticas y sincronizar con Firebase al terminar
  useEffect(() => {
    if (gameMode !== 'online' || !onlineGameState || !localPlayerId) return;
    if (onlineGameState.phase !== OnlineGamePhase.GAME_OVER) return;
    if (onlineRecordedGameIdRef.current === onlineGameState.id) return;
    onlineRecordedGameIdRef.current = onlineGameState.id;

    const onlineWinner = onlineGameState.winner;
    if (!onlineWinner) return; // Sala cancelada sin ganador: no cuenta

    const playerWon = onlineWinner.id === localPlayerId;
    const updatedStats = statsService.endSession(playerWon);
    setStats(updatedStats);

    // Solo sincronizar online las cuentas registradas (no invitados anónimos)
    if (firebaseService.isRegisteredUser()) {
      const profile = profileService.getProfile();
      const playerName = profile?.name || localPlayer?.name || 'Jugador';
      const onlineStats = {
        totalWins: updatedStats.gamesWon,
        totalGames: updatedStats.gamesPlayed,
        totalPlacements: updatedStats.totalCardsPlaced,
        correctPlacements: updatedStats.correctPlacements,
        bestStreak: updatedStats.longestWinStreak,
        currentStreak: updatedStats.currentWinStreak,
      };
      void firebaseService.syncStats(onlineStats, playerName).catch(error => {
        console.error('[Firebase] Sync online game error:', error);
      });
      // Clasificación global (leaderboard/{uid}); requiere reglas actualizadas
      void firebaseService.submitLeaderboardResult(playerWon, playerName);
    }

    const newlyUnlocked = updatedStats.achievements.find(
      a => a.unlockedAt && (!stats.achievements.find(sa => sa.id === a.id)?.unlockedAt)
    );
    if (newlyUnlocked) {
      setNewAchievement(newlyUnlocked);
    }
  }, [gameMode, onlineGameState?.phase, onlineGameState?.id, localPlayerId]);

  useEffect(() => {
    if (!selectedTurnBasedGameId) {
      setTurnBasedGame(null);
      return;
    }

    return firebaseService.subscribeToTurnBasedGame(selectedTurnBasedGameId, setTurnBasedGame);
  }, [selectedTurnBasedGameId]);

  useEffect(() => {
    if (!turnBasedGame || turnBasedGame.status !== 'active') return;
    const expiresAt = typeof turnBasedGame.expiresAt?.toMillis === 'function'
      ? turnBasedGame.expiresAt.toMillis()
      : typeof turnBasedGame.expiresAt?.toDate === 'function'
        ? turnBasedGame.expiresAt.toDate().getTime()
        : new Date(turnBasedGame.expiresAt).getTime();
    const currentUserId = firebaseService.getCurrentUserId();
    if (expiresAt <= Date.now() && turnBasedGame.currentTurnPlayerId !== currentUserId) {
      void firebaseService.claimTurnBasedTimeout(turnBasedGame.id);
    }
  }, [turnBasedGame?.id, turnBasedGame?.status, turnBasedGame?.currentTurnPlayerId, turnBasedGame?.expiresAt]);

  // Al iniciar sesión con una cuenta registrada:
  // descargar perfil y progreso privado de la nube y combinarlos con lo local.
  // Los resultados competitivos se registran atómicamente en Cloud Functions.
  useEffect(() => {
    const unsubscribe = firebaseService.onAuthStateChange((user) => {
      setIsRegisteredUser(Boolean(user && !user.isAnonymous));
      if (user && !user.isAnonymous) {
        void (async () => {
          const cloudChanged = await firebaseService.syncPlayerDataFromCloud();
          if (cloudChanged) setStats(statsService.loadStats());
        })();
      }
    });
    return () => unsubscribe();
  }, []);

  const handleTurnBasedMove = (card: CardType, timelineIndex: number) => {
    if (!turnBasedGame) return;
    firebaseService.makeTurnBasedMove(turnBasedGame.id, card.id, timelineIndex);
  };

  const handleExitTurnBasedGame = () => {
    setSelectedTurnBasedGameId(null);
    setTurnBasedGame(null);
    setGameMode(null);
    setGamePhase(GamePhase.MENU);
  };

  const renderTurnBasedGame = () => {
    if (!turnBasedGame) {
      return <div className="text-white">Sincronizando partida por turnos...</div>;
    }

    const currentUserId = firebaseService.getCurrentUserId();
    const turnPlayers: Player[] = turnBasedGame.players.map(player => ({
      id: player.id,
      name: player.name,
      isAI: false,
      hand: turnBasedGame.playerHands[player.id] || [],
    }));
    const currentTurnIndex = Math.max(0, turnPlayers.findIndex(player => player.id === turnBasedGame.currentTurnPlayerId));
    const localTurnPlayer = turnPlayers.find(player => player.id === currentUserId) || null;
    const currentTurnPlayer = turnPlayers[currentTurnIndex];

    if (turnBasedGame.status === 'finished') {
      const winningPlayer = turnPlayers.find(player => player.id === turnBasedGame.winnerId);
      return winningPlayer ? (
        <GameOver
          winner={winningPlayer}
          onRestart={handleExitTurnBasedGame}
          restartLabel="VOLVER AL INICIO"
          loserName={currentUserId && winningPlayer.id !== currentUserId
            ? (turnPlayers.find(player => player.id === currentUserId)?.name || 'Jugador')
            : undefined}
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-8 md:p-10 rounded-sm max-w-md text-center"
          style={{ border: '1px solid rgba(201,162,39,.35)', background: 'rgba(0,0,0,.35)', backdropFilter: 'blur(4px)' }}>
          <h2 className="font-display font-bold text-2xl md:text-3xl tracking-wider m-0 mb-6" style={{ color: '#e5c96a' }}>
            Partida terminada
          </h2>
          <button onClick={handleExitTurnBasedGame} className="btn-gold px-8 py-3 text-sm">
            VOLVER AL MENÚ
          </button>
        </div>
      );
    }

    if (!currentTurnPlayer) {
      return <div className="text-white">No se pudo cargar el turno actual.</div>;
    }

    return (
      <GameBoard
        players={turnPlayers}
        currentPlayer={currentTurnPlayer}
        timeline={turnBasedGame.timeline}
        deckSize={turnBasedGame.deck.length}
        topOfDeck={turnBasedGame.deck[turnBasedGame.deck.length - 1] || null}
        discardPile={turnBasedGame.discardPile}
        message={currentTurnPlayer.id === currentUserId ? 'Es tu turno.' : `Esperando a ${currentTurnPlayer.name}...`}
        onAttemptPlaceCard={() => {}}
        onPlaceCardOnline={handleTurnBasedMove}
        gameMode="online"
        localPlayer={localTurnPlayer}
        isAnimating={false}
        revealedAICard={null}
        onExitGame={handleExitTurnBasedGame}
      />
    );
  };

  const renderContent = () => {
    if (selectedTurnBasedGameId) {
      return renderTurnBasedGame();
    }

    switch (gamePhase) {
      case GamePhase.MENU:
        return (
          <MainMenuEnhanced
            onSelectMode={handleSelectMode}
            onShowStats={() => setShowStats(true)}
            onShowTutorial={() => setShowTutorial(true)}
            onShowProfile={() => setShowProfile(true)}
            onShowLeaderboard={() => setShowLeaderboard(true)}
            onShowSoundSettings={() => setShowSoundSettings(true)}
            onShowAuth={() => setShowAuth(true)}
            onShowFriends={() => setShowFriends(true)}
            onShowTurnBasedGames={() => setShowTurnBasedGames(true)}
            onShowDlc={() => setShowDlc(true)}
          />
        );
      case GamePhase.SETUP:
        if (gameMode === 'local') return <GameSetup onStartGame={handleStartLocalGame} onBack={handleRestart} />;
        if (gameMode === 'ai') return <AISetup onStartGame={handleStartAIGame} onBack={handleRestart} />;
        if (gameMode === 'online') return <OnlineSetup onJoinLobby={handleJoinLobby} onBack={handleRestart} />;
        return null;
      case GamePhase.LOBBY:
        return onlineGameState && localPlayerId ? (
          <OnlineLobby
            gameState={onlineGameState}
            localPlayerId={localPlayerId}
            onStartGame={handleStartOnlineGame}
            onAddBot={handleAddBotOnline}
            onBack={handleRestart}
          />
        ) : <div>Cargando...</div>
      case GamePhase.PLAYING:
        if (gameMode === 'online') {
            return onlineGameState && localPlayer ? (
              <GameBoard
                players={onlineGameState.players}
                currentPlayer={onlineGameState.players[onlineGameState.currentPlayerIndex]}
                timeline={onlineGameState.timeline}
                deckSize={onlineGameState.deck.length}
                topOfDeck={onlineGameState.deck[onlineGameState.deck.length -1] || null}
                discardPile={onlineGameState.discardPile}
                message={onlineGameState.message}
                onAttemptPlaceCard={() => {}}
                onPlaceCardOnline={handlePlaceCardOnline}
                gameMode={gameMode}
                localPlayer={localPlayer}
                isAnimating={!!animation}
                highlightedTimelineCardId={highlightedTimelineCardId}
                highlightedHandCardId={highlightedHandCardId}
                revealedAICard={null}
                onExitGame={handleExitGame}
              />
            ) : <div>Sincronizando partida online...</div>
        }
        return currentPlayer ? (
          <GameBoard
            players={players}
            currentPlayer={currentPlayer}
            timeline={timeline}
            onAttemptPlaceCard={handleAttemptPlaceCard}
            deckSize={deck.length}
            topOfDeck={deck[deck.length - 1] || null}
            discardPile={discardPile}
            message={message}
            revealedAICard={revealedAICard}
            gameMode={gameMode}
            hidingCardId={hidingCardId}
            highlightedTimelineCardId={highlightedTimelineCardId}
            highlightedHandCardId={highlightedHandCardId}
            isAnimating={!!animation}
            onExitGame={handleExitGame}
            isStudyMode={isStudyMode}
          />
        ) : <div>Cargando...</div>;
      case GamePhase.TRANSITION:
        return <TurnTransition playerName={currentPlayer.name} onContinue={() => setGamePhase(GamePhase.PLAYING)} />;
      case GamePhase.GAME_OVER:
        const finalWinner = gameMode === 'online' ? onlineGameState?.winner : winner;
        const gameOverMessage = gameMode === 'online' ? onlineGameState?.message : null;
        // Si hay ganador, mostrar pantalla de victoria
        if (finalWinner) {
          // Si el jugador local ha perdido, GameOver muestra «Lo siento, …»
          let defeatedLocalName: string | null = null;
          if (gameMode === 'online') {
            const myId = firebaseService.getCurrentUserId();
            if (myId && finalWinner.id !== myId) {
              defeatedLocalName = onlineGameState?.players.find(p => p.id === myId)?.name
                || profileService.getProfile()?.name || 'Jugador';
            }
          } else if (gameMode === 'ai' && finalWinner.isAI) {
            defeatedLocalName = players.find(p => !p.isAI)?.name || 'Jugador';
          }
          return (
            <GameOver
              winner={finalWinner}
              onRestart={handleRematch}
              restartLabel={gameMode === 'online' ? 'SOLICITAR REVANCHA' : 'JUGAR DE NUEVO'}
              restartBusy={rematchBusy}
              onBackToMenu={handleRestart}
              message={gameOverMessage}
              loserName={defeatedLocalName}
            />
          );
        }
        // Si no hay ganador pero hay mensaje (desconexión), mostrar pantalla de partida cancelada
        if (gameOverMessage) {
          return (
            <div className="flex flex-col items-center justify-center p-8 md:p-10 rounded-sm max-w-md text-center"
              style={{ border: '1px solid rgba(201,162,39,.35)', background: 'rgba(0,0,0,.35)', backdropFilter: 'blur(4px)' }}>
              <h2 className="font-display font-bold text-2xl md:text-3xl tracking-wider m-0 mb-4" style={{ color: '#e5c96a' }}>
                Partida terminada
              </h2>
              <p className="font-body italic text-lg m-0 mb-7" style={{ color: '#c9b891' }}>{gameOverMessage}</p>
              <button onClick={handleRestart} className="btn-gold px-8 py-3 text-sm">
                VOLVER AL MENÚ
              </button>
            </div>
          );
        }
        return <div className="text-white">Cargando resultado...</div>;
      default:
        return <div>Error: Unknown game phase.</div>;
    }
  };

  // Oculto: el chip de jugadores de la barra superior del nuevo GameBoard ya muestra esta información
  const showPlayerStatus = false;
  const showLogo = [GamePhase.MENU, GamePhase.SETUP, GamePhase.LOBBY].includes(gamePhase) && !selectedTurnBasedGameId;

  return (
    <div className="w-full max-w-full min-h-screen overflow-x-clip flex flex-col items-center justify-start md:justify-center p-2 md:p-4 pt-4 pb-8 text-white font-sans">
      {showPlayerStatus && currentPlayer && (
        <PlayerStatus
          players={players}
          currentPlayerId={currentPlayer.id}
          discardPileCount={discardPile.length}
          isStudyMode={isStudyMode}
        />
      )}

      {showLogo && (
        <img
          src={LOGO_URL}
          alt="JW Timeline Logo"
          className="w-28 md:w-72 mb-4 md:mb-8"
        />
      )}

      {renderContent()}

      {feedback && <FeedbackMessage type={feedback} />}
      {isAITurnMessageVisible && (
        <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none"
          style={{ background: 'rgba(10,7,3,.55)', backdropFilter: 'blur(2px)' }}>
          <div
            className="px-10 py-6 md:px-14 md:py-8 rounded-sm text-center"
            role="status"
            aria-live="polite"
            style={{ border: '1px solid rgba(201,162,39,.5)', background: 'rgba(10,7,3,.72)', boxShadow: '0 18px 50px rgba(0,0,0,.5)' }}
          >
            <p className="font-display font-bold text-3xl md:text-5xl tracking-wider m-0 animate-pulse"
              style={{ color: '#e5c96a', textShadow: '0 2px 18px rgba(201,162,39,.35)' }}>
              Turno de la IA
            </p>
          </div>
        </div>
      )}

      <AnimationLayerEnhanced animation={animation} />

      {/* Modal Panels */}
      {showStats && <StatsPanel onClose={() => setShowStats(false)} />}
      {showTutorial && (
        <Tutorial
          onComplete={() => setShowTutorial(false)}
          onSkip={() => setShowTutorial(false)}
        />
      )}
      {showProfile && <ProfilePanel onClose={() => setShowProfile(false)} />}
      {showLeaderboard && <LeaderboardPanel onClose={() => setShowLeaderboard(false)} />}
      {showSoundSettings && <SoundControls onClose={() => setShowSoundSettings(false)} />}
      {showAuth && (
        <AuthPanel
          onClose={() => setShowAuth(false)}
          onSuccess={() => setShowAuth(false)}
        />
      )}
      {showFriends && (
        <FriendsPanel
          onClose={() => setShowFriends(false)}
          onInviteFriend={async (friendId, friendName) => {
            try {
              const profile = profileService.getProfile();
              const playerName = profile?.name || 'Jugador';
              const result = await gameService.createGame(playerName);
              const invitationSent = await firebaseService.sendGameInvitation(friendId, result.gameId, 'realtime');
              if (!invitationSent) {
                gameService.disconnect();
                return false;
              }

              setLocalPlayerId(result.playerId);
              gameService.subscribeToGame(result.gameId, setOnlineGameState);
              setShowFriends(false);
              setGameMode('online');
              setGamePhase(GamePhase.LOBBY);
              return true;
            } catch (error) {
              console.error('[App] Error al invitar a una partida:', error);
              gameService.disconnect();
              return false;
            }
          }}
        />
      )}
      {/* Game Invitations - siempre visible en el menú */}
      {gamePhase === GamePhase.MENU && !selectedTurnBasedGameId && isRegisteredUser && (
        <GameInvitationsPanel
          onAcceptInvitation={async (gameId, invitationMode) => {
            if (invitationMode === 'turnbased') {
              setSelectedTurnBasedGameId(gameId);
              setGameMode('online');
              setGamePhase(GamePhase.MENU);
              return;
            }

            const profile = profileService.getProfile();
            const playerName = profile?.name || 'Jugador';
            const result = await gameService.joinGame(gameId, playerName);

            if (result.success && result.playerId) {
              setLocalPlayerId(result.playerId);
              gameService.subscribeToGame(gameId, setOnlineGameState);
              setGameMode('online');
              setGamePhase(GamePhase.LOBBY);
            }
          }}
          onClose={() => {}}
        />
      )}
      {/* Turn-based Games Panel */}
      {showTurnBasedGames && (
        <TurnBasedGamesPanel
          onSelectGame={(gameId) => {
            setSelectedTurnBasedGameId(gameId);
            setGameMode('online');
            setShowTurnBasedGames(false);
          }}
          onClose={() => setShowTurnBasedGames(false)}
        />
      )}
      {showDlc && <DlcPanel onClose={() => setShowDlc(false)} />}
      {newAchievement && (
        <AchievementNotification
          achievement={newAchievement}
          onClose={() => setNewAchievement(null)}
        />
      )}
    </div>
  );
};

export default AppEnhanced;
