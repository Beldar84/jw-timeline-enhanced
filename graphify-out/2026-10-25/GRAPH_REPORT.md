# Graph Report - jw-timeline-enhanced  (2026-10-25)

## Corpus Check
- 132 files · ~3,743,972 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 16 file(s) not represented in the graph (top: .css 4, .ttf 4, .woff2 3)

## Summary
- 2010 nodes · 3542 edges · 84 communities (74 shown, 10 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 114 edges (avg confidence: 0.83)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `44a3b846`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- index.ts
- App
- OnlineGamePhase
- soundService.ts
- OnlineSetup.tsx
- drawText
- game.cpp
- firebaseService.ts
- leaderboardService
- gameService
- AISetup.tsx
- types.ts
- main.cpp
- build_workbook.mjs
- statsService
- game.hpp
- Game
- core_tests.cpp
- compilerOptions
- extract_sources.py
- 🚀 Guía Completa para Deploy en Vercel
- StatsPanel.tsx
- functions/package.json
- package.json
- PersistentStats
- CardFlight
- TextureInfo
- compilerOptions
- persistence.cpp
- JW Timeline - Versión Mejorada
- AudioSynth
- deckService
- PlacementResult
- Game::chooseAiMove
- 🔙 Fix: Botones Volver + Tutorial Solo Desktop
- LdnWireless
- os
- profileService
- App.tsx
- dlcService.ts
- vercel.json
- 🚀 Inicio Rápido - JW Timeline Mejorado
- SDL_Rect
- MenuEntry
- TcpChannel
- 📱 Fix: Scroll Completo en Móvil - DeckSelector y OnlineSetup
- ✅ ¡TODO LISTO! - JW Timeline con Imágenes HD
- 📋 Resumen de Cambios - Sesión 22 Enero 2026
- 🏗️ Arquitectura del Sistema - JW Timeline Mejorado
- 🔊 Sistema de Sonidos Mejorado
- draft.ts
- build-with-docker.sh
- JW Timeline - Versión Mejorada 🎮📖
- 3. Seguridad
- 🔧 Fix Final: Botón Volver + Tutorial Móvil
- main.tsx
- server.ts
- 🎮 JW Timeline - Resumen Visual de Mejoras
- 🔧 Cambios Aplicados - Enero 2026
- ✅ Imágenes Locales Configuradas - Alta Calidad
- MainMenuEnhanced.tsx
- 🔧 Fix: Scroll en Selector de Mazos + Botón Salir
- dlcFormat.ts
- importers.ts
- Expansiones (DLC): guía del Estudio
- ✅ Mejoras de Diseño Móvil Aplicadas
- testAuthorityAndPrivacy
- Frame
- network_transport.cpp
- NetworkView
- generate_card_data.mjs
- Writer
- 🖥️ Mejora: Timeline Más Grande en Desktop
- cardRenderer.ts
- 🔧 Correcciones Finales - Diseño Móvil
- Q: ¿Añadirías alguna mejora al port de Switch?
- 🔧 Fix: Scroll Vertical para Ver Cartas Completas
- pack
- sys
- time
- urllib_request
- game

## God Nodes (most connected - your core abstractions)
1. `App` - 174 edges
2. `Game` - 48 edges
3. `react` - 38 edges
4. `LdnWireless` - 36 edges
5. `Card` - 32 edges
6. `statsService` - 31 edges
7. `gameService` - 30 edges
8. `profileService` - 26 edges
9. `TcpChannel` - 26 edges
10. `soundService` - 24 edges

## Surprising Connections (you probably didn't know these)
- `GameOverProps` --references--> `Player`  [EXTRACTED]
  components/GameOver.tsx → types.ts
- `TimelineMove` --references--> `Card`  [EXTRACTED]
  utils/timelineRules.ts → types.ts
- `PlayerStatusProps` --references--> `Player`  [EXTRACTED]
  App.tsx → types.ts
- `AppEnhanced()` --calls--> `drawReplacementCard()`  [EXTRACTED]
  App.tsx → utils/drawReplacementCard.ts
- `AppEnhanced()` --calls--> `shuffleArray()`  [EXTRACTED]
  App.tsx → utils/shuffle.ts

## Import Cycles
- None detected.

## Communities (84 total, 10 thin omitted)

### Community 0 - "index.ts"
Cohesion: 0.08
Nodes (68): applyRealtimeMove(), applyTurnBasedMove(), canPlaceCard(), dealCards(), drawPenaltyCard(), emptyMoveStats(), GameCard, GamePlayer (+60 more)

### Community 1 - "App"
Cohesion: 0.03
Nodes (79): InspectionArea, PadState, Screen, SDL_Renderer, SDL_Window, App, aiTurnDue_, audio_ (+71 more)

### Community 2 - "OnlineGamePhase"
Cohesion: 0.50
Nodes (4): OnlineGamePhase, GAME_OVER, LOBBY, PLAYING

### Community 3 - "soundService.ts"
Cohesion: 0.15
Nodes (15): backgroundMusicTracks, cardFlipSound, clickSound, correctSound, dealCardSound, incorrectSound, initBackgroundMusic(), playSound() (+7 more)

### Community 4 - "OnlineSetup.tsx"
Cohesion: 0.25
Nodes (6): inputStyle, normalizeGameCodeSuffix(), OnlineGameMode, OnlineSetup(), OnlineSetupProps, TurnBasedSetupProps

### Community 5 - "drawText"
Cohesion: 0.20
Nodes (33): SDL_Color, cardFlightInProgress, drawButton, drawCard, drawCircle, drawFooter, drawGoldenAxis, drawImage (+25 more)

### Community 6 - "game.cpp"
Cohesion: 0.08
Nodes (32): algorithm, Card, card_data, ctime, iomanip, istream, ostream, set (+24 more)

### Community 7 - "firebaseService.ts"
Cohesion: 0.06
Nodes (36): FriendsPanel(), FriendsPanelProps, inputStyle, smallBtnBase, Tab, GameInvitationsPanel(), GameInvitationsPanelProps, LeaderboardPanel() (+28 more)

### Community 8 - "leaderboardService"
Cohesion: 0.19
Nodes (8): emptyPeriodStats(), getMonthStart(), getWeekStart(), leaderboardService, PeriodStats, StoredLeaderboard, Leaderboard, LeaderboardEntry

### Community 9 - "gameService"
Cohesion: 0.10
Nodes (16): AppEnhanced(), OnlineLobbyProps, root, rootElement, BIBLICAL_NAMES, gameService, generateShortId(), getRandomBiblicalName() (+8 more)

### Community 10 - "AISetup.tsx"
Cohesion: 0.12
Nodes (18): AISetup(), AISetupProps, BIBLICAL_NAMES, DIFFICULTY_STARS, getRandomBiblicalName(), inputStyle, gameStateService, SavedGameState (+10 more)

### Community 11 - "types.ts"
Cohesion: 0.10
Nodes (29): PlayerStatusProps, AIHand(), AIHandProps, AnimationInfo, AnimationLayerEnhanced(), AnimationLayerProps, Card, CardProps (+21 more)

### Community 12 - "main.cpp"
Cohesion: 0.10
Nodes (44): array, cmath, map, sdl, sdl_image, sdl_ttf, stat, activateHit (+36 more)

### Community 13 - "build_workbook.mjs"
Cohesion: 0.20
Nodes (8): body, data, header, headers, researched, sheet, table, ref_oai_artifact_tool

### Community 15 - "game.hpp"
Cohesion: 0.13
Nodes (19): atomic, cstdint, deque, iosfwd, random, switch, Card, bibleRef (+11 more)

### Community 16 - "Game"
Cohesion: 0.08
Nodes (20): mt19937, Game, applyNetworkView, canPlaceCard, deckId_, discardPile_, drawPile_, drawReplacementCard (+12 more)

### Community 17 - "core_tests.cpp"
Cohesion: 0.27
Nodes (19): pair, sstream, chooseAiMove, placeCard, players_, start, timeline_, Game::playAiTurn() (+11 more)

### Community 18 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, allowJs, experimentalDecorators, isolatedModules, jsx, lib, module (+10 more)

### Community 19 - "extract_sources.py"
Cohesion: 0.25
Nodes (16): json, lxml, bible_book_rows(), canonical_tokens(), chronology_rows(), clean(), is_existing(), jesus_rows() (+8 more)

### Community 20 - "🚀 Guía Completa para Deploy en Vercel"
Cohesion: 0.04
Nodes (45): 🔄 Actualizaciones Futuras, Autenticar, Auto-Deploy, 📊 Checklist de Deploy, Compartir tu Juego, Configuración de Build, 🌐 Configuración Final en Vercel, Costos (+37 more)

### Community 21 - "StatsPanel.tsx"
Cohesion: 0.13
Nodes (13): AchievementNotification(), AchievementNotificationProps, Bar(), pct(), StatsPanel(), StatsPanelProps, StatsTab, TABS (+5 more)

### Community 22 - "functions/package.json"
Cohesion: 0.10
Nodes (20): dependencies, firebase-admin, firebase-functions, devDependencies, typescript, vitest, engines, node (+12 more)

### Community 23 - "package.json"
Cohesion: 0.05
Nodes (42): dependencies, firebase, react, react-dom, devDependencies, @firebase/rules-unit-testing, tailwindcss, @tailwindcss/vite (+34 more)

### Community 24 - "PersistentStats"
Cohesion: 0.13
Nodes (15): int64_t, PersistentStats, accuracy, correctPlacements, currentWinStreak, fastestWinSeconds, gamesLost, gamesPlayed (+7 more)

### Community 25 - "CardFlight"
Cohesion: 0.12
Nodes (16): cardHighlighted, updateCardHighlights, CardFlight, beginsAt, cardId, duration, faceDown, from (+8 more)

### Community 26 - "TextureInfo"
Cohesion: 0.15
Nodes (14): FontFace, SDL_Texture, clearTextCache, font, image, textTexture, trimImageCache, TextureInfo (+6 more)

### Community 27 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir, rootDir, skipLibCheck (+4 more)

### Community 28 - "persistence.cpp"
Cohesion: 0.19
Nodes (19): cstdio, fstream, persistence, UserSettings, largeText, reduceMotion, volume, commitStorage() (+11 more)

### Community 29 - "JW Timeline - Versión Mejorada"
Cohesion: 0.05
Nodes (42): 1. ✅ Sistema de Estadísticas y Puntuación, 2. 📚 Múltiples Mazos Temáticos, 3. 🏆 Sistema de Logros, 4. 🎓 Tutorial Interactivo, 5. 💫 Animaciones Mejoradas, 6. 🔔 Notificaciones de Logros, Accesibilidad, AnimationLayer (+34 more)

### Community 30 - "AudioSynth"
Cohesion: 0.22
Nodes (6): SDL_AudioDeviceID, SDL_AudioSpec, AudioSynth, actual_, device_, volume_

### Community 31 - "deckService"
Cohesion: 0.14
Nodes (5): DECK_ICONS, DeckSelector(), DeckSelectorProps, difficultyStars(), deckService

### Community 32 - "PlacementResult"
Cohesion: 0.11
Nodes (18): PlacementResult, cardId, correct, gameOver, nextPlayerIndex, playerIndex, replacementCardId, timelineIndex (+10 more)

### Community 33 - "Game::chooseAiMove"
Cohesion: 0.33
Nodes (6): optional, AiMove, cardId, timelineIndex, aiErrorRate, Game::chooseAiMove()

### Community 34 - "🔙 Fix: Botones Volver + Tutorial Solo Desktop"
Cohesion: 0.05
Nodes (42): 1. Botón Volver en OnlineSetup, 1. Sin Botón Volver en Setup Online, 2. Botón Volver en OnlineLobby, 2. Sin Botón Volver en Sala de Espera, 3. Tutorial Automático en Móvil, 3. Tutorial Solo en Desktop, 4. Integración en App.tsx, Ahora: (+34 more)

### Community 35 - "LdnWireless"
Cohesion: 0.06
Nodes (46): LdnNetworkInfo, LdnSecurityConfig, LdnUserConfig, State, Kind, Result, string, uint8_t (+38 more)

### Community 37 - "profileService"
Cohesion: 0.13
Nodes (9): inputStyle, labelStyle, ProfilePanel(), ProfilePanelProps, profileService, StoredProfile, PLAYER_LEVELS, PlayerLevel (+1 more)

### Community 38 - "App.tsx"
Cohesion: 0.06
Nodes (29): BIBLICAL_AI_NAMES, AuthMode, AuthPanel(), AuthPanelProps, inputStyle, labelStyle, FeedbackMessage(), FeedbackMessageProps (+21 more)

### Community 39 - "dlcService.ts"
Cohesion: 0.10
Nodes (19): ACCENTS, DlcPanel(), DlcPanelProps, getRevision(), subscribe(), DLC_CATALOG_URL, dlcCardToGameCard(), DlcCatalog (+11 more)

### Community 40 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, installCommand, outputDirectory, rewrites

### Community 41 - "🚀 Inicio Rápido - JW Timeline Mejorado"
Cohesion: 0.05
Nodes (36): 1️⃣ Instalar, 1. Sistema de Estadísticas, 2️⃣ Configurar (opcional), 2. Mazos Temáticos (9 mazos), 3️⃣ Ejecutar, ⚡ 3 Pasos para Empezar, 3. Tutorial Interactivo, 4. Sistema de Logros (11 logros) (+28 more)

### Community 42 - "SDL_Rect"
Cohesion: 0.14
Nodes (21): HitKind, SDL_Rect, attemptPlacement, drawCardRotated, drawHighlight, drawImageRotated, handleTouch, networkCanPlay (+13 more)

### Community 43 - "MenuEntry"
Cohesion: 0.50
Nodes (4): MenuAction, MenuEntry, action, label

### Community 44 - "TcpChannel"
Cohesion: 0.10
Nodes (18): size_t, uint8_t, vector, TcpChannel, connecting_, connectTo, framer_, listener_ (+10 more)

### Community 45 - "📱 Fix: Scroll Completo en Móvil - DeckSelector y OnlineSetup"
Cohesion: 0.06
Nodes (35): 1. Contenedor Completo Scrolleable, 1. Contenedor Principal Scrolleable, 1. Contenedor Scrolleable, 2. Flex-Shrink-0, 2. Título Compacto, 2. Título con Flex-Shrink, 3. Grid Sin Scroll Propio, 3. Mensaje de Error Compacto (+27 more)

### Community 46 - "✅ ¡TODO LISTO! - JW Timeline con Imágenes HD"
Cohesion: 0.06
Nodes (35): 1️⃣ Abrir Terminal, 2️⃣ Iniciar el Servidor, 3️⃣ Limpiar Caché del Navegador, 4️⃣ Abrir en el Navegador, 🎮 ¡A Jugar!, ✅ Ahora (Imágenes HD), ❌ Antes (Imágenes Borrosas), Características Completas (+27 more)

### Community 47 - "📋 Resumen de Cambios - Sesión 22 Enero 2026"
Cohesion: 0.05
Nodes (36): 1. App.tsx, 1. Contenedor Scrolleable, 1. ❌ Scroll Insuficiente en Móvil (Selector de Mazos), 2. components/DeckSelector.tsx, 2. Elementos No-Comprimibles, 2. ❌ Scroll Insuficiente en Móvil (Setup Online), 3. components/OnlineSetup.tsx, 3. Responsive Mobile-First (+28 more)

### Community 48 - "🏗️ Arquitectura del Sistema - JW Timeline Mejorado"
Cohesion: 0.06
Nodes (32): 1️⃣ Capa de Servicios (Business Logic), 2️⃣ Capa de Componentes (UI), App.tsx Lifecycle, 🏗️ Arquitectura del Sistema - JW Timeline Mejorado, Breakpoints, 🧩 Capas de la Aplicación, 🔄 Ciclo de Vida de Componentes, Dependencias Clave (+24 more)

### Community 49 - "🔊 Sistema de Sonidos Mejorado"
Cohesion: 0.06
Nodes (34): 1. **Click** (`playClick()`), 2. **Carta Volteada** (`playCardFlip()`) ✨ NUEVO, 3. **Correcto** (`playCorrect()`), 4. **Incorrecto** (`playIncorrect()`), 5. **Victoria** (`playWin()`), 6. **Repartir Carta** (`playDealCard()`) ✨ NUEVO, Antes:, App (Lógica Principal) (+26 more)

### Community 50 - "draft.ts"
Cohesion: 0.17
Nodes (10): APP_SHELL, artCache, json(), request(), studioApi, PublishRequest, PublishResponse, STUDIO_API (+2 more)

### Community 53 - "JW Timeline - Versión Mejorada 🎮📖"
Cohesion: 0.06
Nodes (32): 💫 Animaciones Elaboradas (MEJORADO), Añadir Nuevos Logros, Añadir Nuevos Mazos, Características, 🌟 Características Principales, 🤝 Contribuir, 🙏 Créditos, 🎮 Cómo Jugar (+24 more)

### Community 54 - "3. Seguridad"
Cohesion: 0.05
Nodes (41): 0. Estado tras las correcciones (26/09/2026), 1. Resumen ejecutivo, 2. Qué está bien, 3. Seguridad, 4. Funcionamiento y fiabilidad, 5. Calidad del código, 6. Rendimiento y PWA, 7. Higiene del repositorio (+33 more)

### Community 55 - "🔧 Fix Final: Botón Volver + Tutorial Móvil"
Cohesion: 0.06
Nodes (31): 1. Botón "Volver al Menú" No Funcionaba en Sala de Espera, 1. Limpieza Completa del Estado en handleRestart, 1. Orden de Limpieza de Estado, 2. Detección Mejorada de Móvil para Tutorial, 2. Limpieza Completa vs Parcial, 2. Tutorial Seguía Apareciendo en Móvil, 3. window.innerWidth vs matchMedia, 4. Dependencias de useEffect (+23 more)

### Community 56 - "main.tsx"
Cohesion: 0.10
Nodes (38): FIRST_DLC_CARD_ID, formatCardYear(), MAX_BIBLE_REF_LENGTH, MAX_CARD_NAME_LENGTH, MAX_CARD_YEAR, MAX_DLC_CARD_ID, MIN_CARD_YEAR, prepareArt() (+30 more)

### Community 57 - "server.ts"
Cohesion: 0.12
Nodes (21): CARD_DATA, @firebase/rules-unit-testing, ref_node_fs, ref_node_http, ref_node_path, ref_vitest, buildCatalogEntry(), CARD_IMAGE_PATTERN (+13 more)

### Community 58 - "🎮 JW Timeline - Resumen Visual de Mejoras"
Cohesion: 0.07
Nodes (29): 1️⃣ Selector de Mazos, 2️⃣ Panel de Estadísticas, 3️⃣ Tutorial Interactivo, 4️⃣ Notificación de Logro, 💫 Animaciones Mejoradas, ANTES ❌, Antes (Animación Lineal), 🎁 Características Extra (+21 more)

### Community 59 - "🔧 Cambios Aplicados - Enero 2026"
Cohesion: 0.07
Nodes (28): 1. 🔍 **Zoom de Cartas - ARREGLADO**, 2. 🌐 **Modo Online - VERIFICADO Y FUNCIONAL**, 3. 📚 **Nueva Documentación**, 🔄 Actualizar el Servidor, Archivos Creados:, Archivos Modificados:, Archivos Sin Cambios:, 🔧 Cambios Aplicados - Enero 2026 (+20 more)

### Community 60 - "✅ Imágenes Locales Configuradas - Alta Calidad"
Cohesion: 0.07
Nodes (27): 1. ✅ Imágenes Consolidadas, 2. ✅ Código Actualizado, 3. ✅ Optimizaciones de Calidad, 🎮 ¡A Jugar!, 🔄 Actualizar una Imagen, ✅ Ahora (Alta Calidad), ✅ Antes (Borroso), ✨ Beneficios de Imágenes Locales (+19 more)

### Community 61 - "MainMenuEnhanced.tsx"
Cohesion: 0.11
Nodes (6): MainMenuEnhanced(), MainMenuEnhancedProps, MODES, ROMAN, RulesModal(), RulesModalProps

### Community 62 - "🔧 Fix: Scroll en Selector de Mazos + Botón Salir"
Cohesion: 0.09
Nodes (22): 1. Scroll Insuficiente en Selector de Mazos (Móvil), 1. Scroll Mejorado en DeckSelector, 2. Botón de Salir Implementado, 2. Falta de Opción para Salir del Juego, App.tsx, 📝 Archivos Modificados, Botón Salir:, Botón Salir: (+14 more)

### Community 63 - "dlcFormat.ts"
Cohesion: 0.17
Nodes (16): DLC_BASE_PATH, DLC_PACK_COLORS, DlcCardEntry, DlcPackColor, MAX_CARDS_PER_PACK, MAX_PACK_DESCRIPTION_LENGTH, MAX_PACK_NAME_LENGTH, PACK_ID_PATTERN (+8 more)

### Community 64 - "importers.ts"
Cohesion: 0.19
Nodes (19): Candidate, ImportDialog(), byTag(), COLUMN_LABELS, columnIndex(), ColumnKey, detectHeader(), MATCHERS (+11 more)

### Community 65 - "Expansiones (DLC): guía del Estudio"
Cohesion: 0.06
Nodes (28): 1. Abrir el Estudio, 2. Crear un paquete, 3. Añadir cartas, 4. Ilustrar, 5. Revisar, 6. Publicar, Cómo lo usa el jugador, Expansiones (DLC): guía del Estudio (+20 more)

### Community 66 - "✅ Mejoras de Diseño Móvil Aplicadas"
Cohesion: 0.10
Nodes (20): 1. **Permitir ver cartas propias cuando no es tu turno**, 2. **Cartas del oponente como grupo compacto**, 3. **Reducir tamaño de Descartes y Mazo en móvil**, 📱 Cambios Realizados, 📊 Comparación de Tamaños, 📦 Cómo Subir los Cambios a Vercel, Diseño Responsivo Mejorado, En Desktop (+12 more)

### Community 67 - "testAuthorityAndPrivacy"
Cohesion: 0.35
Nodes (13): size_t, uint8_t, vector, decodeEvent(), decodeMove(), decodeView(), encodeEvent(), encodeMove() (+5 more)

### Community 68 - "Frame"
Cohesion: 0.13
Nodes (16): cassert, iostream, Frame, data, kind, Framer, buffer_, feed (+8 more)

### Community 69 - "network_transport.cpp"
Cohesion: 0.18
Nodes (14): cstring, close, setNonblocking, again(), Kind, uint16_t, uint32_t, uint8_t (+6 more)

### Community 70 - "NetworkView"
Cohesion: 0.12
Nodes (17): string, uint32_t, NetworkView, current, discard, drawCount, handCounts, names (+9 more)

### Community 71 - "generate_card_data.mjs"
Cohesion: 0.22
Nodes (9): ref_node_url, cards, cppString(), inputPath, outputPath, repoRoot, rows, scriptDir (+1 more)

### Community 72 - "Writer"
Cohesion: 0.20
Nodes (5): string, uint16_t, uint32_t, Writer, bytes

### Community 73 - "🖥️ Mejora: Timeline Más Grande en Desktop"
Cohesion: 0.10
Nodes (20): 1. Cartas del Timeline Más Grandes, 2. Slots de Colocación Más Grandes, 3. Contenedor del Timeline con Más Espacio, 📝 Archivos Modificados, Breakpoint MD, ✅ Cambios Aplicados, ✅ Checklist de Verificación, 📊 Comparación Visual (+12 more)

### Community 74 - "cardRenderer.ts"
Cohesion: 0.19
Nodes (19): getArtBitmap(), CardPreview(), CardPreviewProps, clamp(), ART_BOX, artPlacement(), CARD_HEIGHT, CARD_WIDTH (+11 more)

### Community 75 - "🔧 Correcciones Finales - Diseño Móvil"
Cohesion: 0.13
Nodes (14): ✅ 1. Badge del Contador de Cartas del Oponente, ✅ 2. Mostrar Número Real de Cartas, ✅ 3. Igualar Tamaño de Mazo y Descartes, ✅ 4. Ver Títulos Completos al Hacer Zoom, 📱 Cambios Aplicados (Segunda Iteración), ✅ Checklist de Verificación Post-Deploy, 🔧 Correcciones Finales - Diseño Móvil, En Desktop (+6 more)

### Community 76 - "Q: ¿Añadirías alguna mejora al port de Switch?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: ¿Añadirías alguna mejora al port de Switch?, Source Nodes

### Community 77 - "🔧 Fix: Scroll Vertical para Ver Cartas Completas"
Cohesion: 0.17
Nodes (11): 1. Contenedor Principal (GameBoard), 2. Contenedor de Mano del Jugador, 3. Scroll Interno de PlayerHand, 📝 Archivos Modificados, 📊 Espaciado Total Agregado, 🔧 Fix: Scroll Vertical para Ver Cartas Completas, 🚀 Para Subir, 🧪 Para Verificar (+3 more)

## Knowledge Gaps
- **857 isolated node(s):** `BIBLICAL_AI_NAMES`, `BIBLICAL_NAMES`, `inputStyle`, `DIFFICULTY_STARS`, `AnimationLayerProps` (+852 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1034 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `App` connect `App` to `PlacementResult`, `LdnWireless`, `Frame`, `drawText`, `SDL_Rect`, `main.cpp`, `Game`, `PersistentStats`, `CardFlight`, `TextureInfo`, `persistence.cpp`, `AudioSynth`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `react` connect `types.ts` to `importers.ts`, `OnlineSetup.tsx`, `profileService`, `App.tsx`, `dlcService.ts`, `firebaseService.ts`, `gameService`, `AISetup.tsx`, `cardRenderer.ts`, `dlcFormat.ts`, `StatsPanel.tsx`, `package.json`, `main.tsx`, `MainMenuEnhanced.tsx`, `deckService`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Why does `Game` connect `Game` to `Game::chooseAiMove`, `App`, `Frame`, `game.cpp`, `NetworkView`, `main.cpp`, `game.hpp`, `core_tests.cpp`, `PersistentStats`, `persistence.cpp`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `BIBLICAL_AI_NAMES`, `BIBLICAL_NAMES`, `inputStyle` to the rest of the system?**
  _857 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07511737089201878 - nodes in this community are weakly interconnected._
- **Should `App` be split into smaller, more focused modules?**
  _Cohesion score 0.02531645569620253 - nodes in this community are weakly interconnected._
- **Should `soundService.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14619883040935672 - nodes in this community are weakly interconnected._