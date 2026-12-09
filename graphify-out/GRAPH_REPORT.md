# Graph Report - jw-timeline-enhanced  (2026-10-29)

## Corpus Check
- Large corpus: 516 files · ~3,748,189 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 2029 nodes · 3576 edges · 87 communities (77 shown, 10 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 114 edges (avg confidence: 0.83)
- Token cost: 0 input · 0 output

## Cobertura de esta actualizacion (2026-10-29)

- Codigo actualizado localmente mediante `graphify update .` y extraccion semantica del asistente para `docs/DLC.md`, el diseno aprobado y el plan del editor. El corpus grande no se ha reextraido semanticamente en su totalidad.
- Sin llamadas a APIs externas. Tokens del asistente no expuestos por el runtime; el coste cero de la extraccion AST no contabiliza esta semantica.
- El resto de documentos e imagenes conserva su cobertura anterior y puede estar desactualizado.
- Persiste la advertencia de extraccion parcial de `switch-port/source/network_transport.cpp`, linea 69; no afecta al editor web.
- El diagnostico detecta cuatro relaciones de un nodo consigo mismo; no detecta extremos ausentes ni relaciones colapsadas.

## Community Hubs (Navigation)
- App
- index.ts
- App.tsx
- main.cpp
- 🚀 Guía Completa para Deploy en Vercel
- package.json
- 🔙 Fix: Botones Volver + Tutorial Solo Desktop
- JW Timeline - Versión Mejorada
- 3. Seguridad
- game.cpp
- 🚀 Inicio Rápido - JW Timeline Mejorado
- 📋 Resumen de Cambios - Sesión 22 Enero 2026
- persistence.cpp
- 📱 Fix: Scroll Completo en Móvil - DeckSelector y OnlineSetup
- ✅ ¡TODO LISTO! - JW Timeline con Imágenes HD
- 🔊 Sistema de Sonidos Mejorado
- LdnWireless
- firebaseService.ts
- 🏗️ Arquitectura del Sistema - JW Timeline Mejorado
- JW Timeline - Versión Mejorada 🎮📖
- drawText
- 🔧 Fix Final: Botón Volver + Tutorial Móvil
- main.tsx
- network_protocol.cpp
- Card
- types.ts
- 🎮 JW Timeline - Resumen Visual de Mejoras
- 🔧 Cambios Aplicados - Enero 2026
- gameService
- ✅ Imágenes Locales Configuradas - Alta Calidad
- Game
- cardRenderer.ts
- gameService.ts
- statsService
- PlacementResult
- profileService
- Estudio local de expansiones
- 🔧 Fix: Scroll en Selector de Mazos + Botón Salir
- ldn_wireless.cpp
- deckService
- draft.ts
- importers.ts
- TcpChannel
- game.hpp
- ✅ Mejoras de Diseño Móvil Aplicadas
- 🖥️ Mejora: Timeline Más Grande en Desktop
- JW Timeline Enhanced
- functions/package.json
- SDL_Rect
- leaderboardService
- core_tests.cpp
- soundService.ts
- compilerOptions
- StatsPanel.tsx
- ref_vitest
- dlcService
- network_transport.cpp
- extract_sources.py
- NetworkView
- MainMenuEnhanced.tsx
- CardFlight
- 🔧 Correcciones Finales - Diseño Móvil
- dlcFormat.ts
- textTexture
- server.ts
- Frame
- compilerOptions
- gameStateService.ts
- PublishDialog.tsx
- 🔧 Fix: Scroll Vertical para Ver Cartas Completas
- AudioSynth
- dlcService.ts
- testAuthorityAndPrivacy
- build_workbook.mjs
- DlcPanel.tsx
- OnlineSetup.tsx
- vercel.json
- Q: ¿Añadirías alguna mejora al port de Switch?
- MenuEntry
- build-with-docker.sh
- game
- os
- sys
- time
- urllib_request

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
- `Encuadre con arrastre, zoom y teclado` --references--> `CardPreview()`  [EXTRACTED]
  docs/DLC.md → studio/CardPreview.tsx
- `Borde rasgado, cartela dorada y Timeline JW` --references--> `renderCard()`  [EXTRACTED]
  docs/DLC.md → studio/cardRenderer.ts
- `Preparar manifiesto, imagenes y catalogo local` --references--> `PublishDialog()`  [EXTRACTED]
  docs/DLC.md → studio/PublishDialog.tsx
- `Descarga individual WebP con fallback JPEG` --references--> `exportCard()`  [EXTRACTED]
  docs/DLC.md → studio/cardRenderer.ts
- `GameOverProps` --references--> `Player`  [EXTRACTED]
  components/GameOver.tsx → types.ts

## Import Cycles
- None detected.

## Communities (87 total, 10 thin omitted)

### Community 0 - "App"
Cohesion: 0.03
Nodes (79): InspectionArea, PadState, Screen, SDL_Renderer, SDL_Window, App, aiTurnDue_, audio_ (+71 more)

### Community 1 - "index.ts"
Cohesion: 0.08
Nodes (68): applyRealtimeMove(), applyTurnBasedMove(), canPlaceCard(), dealCards(), drawPenaltyCard(), emptyMoveStats(), GameCard, GamePlayer (+60 more)

### Community 2 - "App.tsx"
Cohesion: 0.06
Nodes (37): BIBLICAL_AI_NAMES, AuthMode, AuthPanel(), AuthPanelProps, inputStyle, labelStyle, FeedbackMessage(), FeedbackMessageProps (+29 more)

### Community 3 - "main.cpp"
Cohesion: 0.10
Nodes (44): array, cmath, map, sdl, sdl_image, sdl_ttf, stat, activateHit (+36 more)

### Community 4 - "🚀 Guía Completa para Deploy en Vercel"
Cohesion: 0.04
Nodes (45): 🔄 Actualizaciones Futuras, Autenticar, Auto-Deploy, 📊 Checklist de Deploy, Compartir tu Juego, Configuración de Build, 🌐 Configuración Final en Vercel, Costos (+37 more)

### Community 5 - "package.json"
Cohesion: 0.05
Nodes (42): dependencies, firebase, react, react-dom, devDependencies, @firebase/rules-unit-testing, tailwindcss, @tailwindcss/vite (+34 more)

### Community 6 - "🔙 Fix: Botones Volver + Tutorial Solo Desktop"
Cohesion: 0.05
Nodes (42): 1. Botón Volver en OnlineSetup, 1. Sin Botón Volver en Setup Online, 2. Botón Volver en OnlineLobby, 2. Sin Botón Volver en Sala de Espera, 3. Tutorial Automático en Móvil, 3. Tutorial Solo en Desktop, 4. Integración en App.tsx, Ahora: (+34 more)

### Community 7 - "JW Timeline - Versión Mejorada"
Cohesion: 0.05
Nodes (42): 1. ✅ Sistema de Estadísticas y Puntuación, 2. 📚 Múltiples Mazos Temáticos, 3. 🏆 Sistema de Logros, 4. 🎓 Tutorial Interactivo, 5. 💫 Animaciones Mejoradas, 6. 🔔 Notificaciones de Logros, Accesibilidad, AnimationLayer (+34 more)

### Community 8 - "3. Seguridad"
Cohesion: 0.05
Nodes (41): 0. Estado tras las correcciones (26/09/2026), 1. Resumen ejecutivo, 2. Qué está bien, 3. Seguridad, 4. Funcionamiento y fiabilidad, 5. Calidad del código, 6. Rendimiento y PWA, 7. Higiene del repositorio (+33 more)

### Community 9 - "game.cpp"
Cohesion: 0.08
Nodes (32): algorithm, Card, card_data, ctime, iomanip, istream, ostream, set (+24 more)

### Community 10 - "🚀 Inicio Rápido - JW Timeline Mejorado"
Cohesion: 0.05
Nodes (36): 1️⃣ Instalar, 1. Sistema de Estadísticas, 2️⃣ Configurar (opcional), 2. Mazos Temáticos (9 mazos), 3️⃣ Ejecutar, ⚡ 3 Pasos para Empezar, 3. Tutorial Interactivo, 4. Sistema de Logros (11 logros) (+28 more)

### Community 11 - "📋 Resumen de Cambios - Sesión 22 Enero 2026"
Cohesion: 0.05
Nodes (36): 1. App.tsx, 1. Contenedor Scrolleable, 1. ❌ Scroll Insuficiente en Móvil (Selector de Mazos), 2. components/DeckSelector.tsx, 2. Elementos No-Comprimibles, 2. ❌ Scroll Insuficiente en Móvil (Setup Online), 3. components/OnlineSetup.tsx, 3. Responsive Mobile-First (+28 more)

### Community 12 - "persistence.cpp"
Cohesion: 0.09
Nodes (34): cstdio, fstream, persistence, int64_t, PersistentStats, accuracy, correctPlacements, currentWinStreak (+26 more)

### Community 13 - "📱 Fix: Scroll Completo en Móvil - DeckSelector y OnlineSetup"
Cohesion: 0.06
Nodes (35): 1. Contenedor Completo Scrolleable, 1. Contenedor Principal Scrolleable, 1. Contenedor Scrolleable, 2. Flex-Shrink-0, 2. Título Compacto, 2. Título con Flex-Shrink, 3. Grid Sin Scroll Propio, 3. Mensaje de Error Compacto (+27 more)

### Community 14 - "✅ ¡TODO LISTO! - JW Timeline con Imágenes HD"
Cohesion: 0.06
Nodes (35): 1️⃣ Abrir Terminal, 2️⃣ Iniciar el Servidor, 3️⃣ Limpiar Caché del Navegador, 4️⃣ Abrir en el Navegador, 🎮 ¡A Jugar!, ✅ Ahora (Imágenes HD), ❌ Antes (Imágenes Borrosas), Características Completas (+27 more)

### Community 15 - "🔊 Sistema de Sonidos Mejorado"
Cohesion: 0.06
Nodes (34): 1. **Click** (`playClick()`), 2. **Carta Volteada** (`playCardFlip()`) ✨ NUEVO, 3. **Correcto** (`playCorrect()`), 4. **Incorrecto** (`playIncorrect()`), 5. **Victoria** (`playWin()`), 6. **Repartir Carta** (`playDealCard()`) ✨ NUEVO, Antes:, App (Lógica Principal) (+26 more)

### Community 16 - "LdnWireless"
Cohesion: 0.07
Nodes (28): atomic, LdnNetworkInfo, State, switch, Kind, Result, string, uint8_t (+20 more)

### Community 17 - "firebaseService.ts"
Cohesion: 0.08
Nodes (26): FriendsPanel(), FriendsPanelProps, inputStyle, smallBtnBase, Tab, callCloudFunction(), cloudFunctions, firebaseApp (+18 more)

### Community 18 - "🏗️ Arquitectura del Sistema - JW Timeline Mejorado"
Cohesion: 0.06
Nodes (32): 1️⃣ Capa de Servicios (Business Logic), 2️⃣ Capa de Componentes (UI), App.tsx Lifecycle, 🏗️ Arquitectura del Sistema - JW Timeline Mejorado, Breakpoints, 🧩 Capas de la Aplicación, 🔄 Ciclo de Vida de Componentes, Dependencias Clave (+24 more)

### Community 19 - "JW Timeline - Versión Mejorada 🎮📖"
Cohesion: 0.06
Nodes (32): 💫 Animaciones Elaboradas (MEJORADO), Añadir Nuevos Logros, Añadir Nuevos Mazos, Características, 🌟 Características Principales, 🤝 Contribuir, 🙏 Créditos, 🎮 Cómo Jugar (+24 more)

### Community 20 - "drawText"
Cohesion: 0.20
Nodes (33): SDL_Color, cardFlightInProgress, drawButton, drawCard, drawCircle, drawFooter, drawGoldenAxis, drawImage (+25 more)

### Community 21 - "🔧 Fix Final: Botón Volver + Tutorial Móvil"
Cohesion: 0.06
Nodes (31): 1. Botón "Volver al Menú" No Funcionaba en Sala de Espera, 1. Limpieza Completa del Estado en handleRestart, 1. Orden de Limpieza de Estado, 2. Detección Mejorada de Móvil para Tutorial, 2. Limpieza Completa vs Parcial, 2. Tutorial Seguía Apareciendo en Móvil, 3. window.innerWidth vs matchMedia, 4. Dependencias de useEffect (+23 more)

### Community 22 - "main.tsx"
Cohesion: 0.11
Nodes (27): FIRST_DLC_CARD_ID, formatCardYear(), MAX_BIBLE_REF_LENGTH, MAX_CARD_NAME_LENGTH, MAX_CARD_YEAR, MAX_DLC_CARD_ID, MIN_CARD_YEAR, prepareArt() (+19 more)

### Community 23 - "network_protocol.cpp"
Cohesion: 0.19
Nodes (19): Kind, size_t, string, uint16_t, uint32_t, uint8_t, vector, decodeEvent() (+11 more)

### Community 24 - "Card"
Cohesion: 0.14
Nodes (23): PlayerStatusProps, AIHand(), AIHandProps, AnimationInfo, AnimationLayerEnhanced(), AnimationLayerProps, Card, CardProps (+15 more)

### Community 25 - "types.ts"
Cohesion: 0.10
Nodes (22): AISetup(), AISetupProps, BIBLICAL_NAMES, DIFFICULTY_STARS, getRandomBiblicalName(), inputStyle, LeaderboardPanel(), LeaderboardPanelProps (+14 more)

### Community 26 - "🎮 JW Timeline - Resumen Visual de Mejoras"
Cohesion: 0.07
Nodes (29): 1️⃣ Selector de Mazos, 2️⃣ Panel de Estadísticas, 3️⃣ Tutorial Interactivo, 4️⃣ Notificación de Logro, 💫 Animaciones Mejoradas, ANTES ❌, Antes (Animación Lineal), 🎁 Características Extra (+21 more)

### Community 27 - "🔧 Cambios Aplicados - Enero 2026"
Cohesion: 0.07
Nodes (28): 1. 🔍 **Zoom de Cartas - ARREGLADO**, 2. 🌐 **Modo Online - VERIFICADO Y FUNCIONAL**, 3. 📚 **Nueva Documentación**, 🔄 Actualizar el Servidor, Archivos Creados:, Archivos Modificados:, Archivos Sin Cambios:, 🔧 Cambios Aplicados - Enero 2026 (+20 more)

### Community 29 - "✅ Imágenes Locales Configuradas - Alta Calidad"
Cohesion: 0.07
Nodes (27): 1. ✅ Imágenes Consolidadas, 2. ✅ Código Actualizado, 3. ✅ Optimizaciones de Calidad, 🎮 ¡A Jugar!, 🔄 Actualizar una Imagen, ✅ Ahora (Alta Calidad), ✅ Antes (Borroso), ✨ Beneficios de Imágenes Locales (+19 more)

### Community 30 - "Game"
Cohesion: 0.08
Nodes (19): mt19937, optional, AiMove, cardId, timelineIndex, Game, aiErrorRate, canPlaceCard (+11 more)

### Community 31 - "cardRenderer.ts"
Cohesion: 0.16
Nodes (24): CardPreview(), CardPreviewProps, clamp(), ART_BOX, artPlacement(), CARD_HEIGHT, CARD_WIDTH, clamp() (+16 more)

### Community 32 - "gameService.ts"
Cohesion: 0.11
Nodes (19): AppEnhanced(), root, rootElement, BIBLICAL_NAMES, generateShortId(), getRandomBiblicalName(), RealtimeGameDocument, toGameState() (+11 more)

### Community 34 - "PlacementResult"
Cohesion: 0.09
Nodes (23): chooseAiMove, PlacementResult, cardId, correct, gameOver, nextPlayerIndex, playerIndex, replacementCardId (+15 more)

### Community 35 - "profileService"
Cohesion: 0.14
Nodes (6): inputStyle, labelStyle, ProfilePanel(), ProfilePanelProps, profileService, PlayerLevel

### Community 36 - "Estudio local de expansiones"
Cohesion: 0.09
Nodes (23): npm run studio en 127.0.0.1:5180, Borradores e ilustraciones en dlc-src, Turnos y Switch usan solo mazo base, Borde rasgado, cartela dorada y Timeline JW, Nombre, fecha y referencia de cada carta, Descarga individual WebP con fallback JPEG, Encuadre con arrastre, zoom y teclado, Estudio local de expansiones (+15 more)

### Community 37 - "🔧 Fix: Scroll en Selector de Mazos + Botón Salir"
Cohesion: 0.09
Nodes (22): 1. Scroll Insuficiente en Selector de Mazos (Móvil), 1. Scroll Mejorado en DeckSelector, 2. Botón de Salir Implementado, 2. Falta de Opción para Salir del Juego, App.tsx, 📝 Archivos Modificados, Botón Salir:, Botón Salir: (+14 more)

### Community 38 - "ldn_wireless.cpp"
Cohesion: 0.16
Nodes (21): LdnSecurityConfig, LdnUserConfig, cancel, fail, release, security, user, Result (+13 more)

### Community 39 - "deckService"
Cohesion: 0.13
Nodes (7): DECK_ICONS, DeckSelector(), DeckSelectorProps, difficultyStars(), CARD_DATA, Deck, deckService

### Community 40 - "draft.ts"
Cohesion: 0.14
Nodes (16): APP_SHELL, DlcPackColor, artCache, json(), request(), PublishResponse, STUDIO_API, STUDIO_HEADER (+8 more)

### Community 41 - "importers.ts"
Cohesion: 0.19
Nodes (19): Candidate, ImportDialog(), byTag(), COLUMN_LABELS, columnIndex(), ColumnKey, detectHeader(), MATCHERS (+11 more)

### Community 42 - "TcpChannel"
Cohesion: 0.10
Nodes (18): size_t, uint8_t, vector, TcpChannel, connecting_, connectTo, framer_, listener_ (+10 more)

### Community 43 - "game.hpp"
Cohesion: 0.15
Nodes (16): cstdint, deque, iosfwd, random, Card, bibleRef, id, name (+8 more)

### Community 44 - "✅ Mejoras de Diseño Móvil Aplicadas"
Cohesion: 0.10
Nodes (20): 1. **Permitir ver cartas propias cuando no es tu turno**, 2. **Cartas del oponente como grupo compacto**, 3. **Reducir tamaño de Descartes y Mazo en móvil**, 📱 Cambios Realizados, 📊 Comparación de Tamaños, 📦 Cómo Subir los Cambios a Vercel, Diseño Responsivo Mejorado, En Desktop (+12 more)

### Community 45 - "🖥️ Mejora: Timeline Más Grande en Desktop"
Cohesion: 0.10
Nodes (20): 1. Cartas del Timeline Más Grandes, 2. Slots de Colocación Más Grandes, 3. Contenedor del Timeline con Más Espacio, 📝 Archivos Modificados, Breakpoint MD, ✅ Cambios Aplicados, ✅ Checklist de Verificación, 📊 Comparación Visual (+12 more)

### Community 46 - "JW Timeline Enhanced"
Cohesion: 0.10
Nodes (18): Historial, Cambiar una imagen del mazo base, Comprobaciones, Desarrollo, Estructura, Expansiones (DLC), JW Timeline Enhanced, Modelo de seguridad (+10 more)

### Community 47 - "functions/package.json"
Cohesion: 0.10
Nodes (20): dependencies, firebase-admin, firebase-functions, devDependencies, typescript, vitest, engines, node (+12 more)

### Community 48 - "SDL_Rect"
Cohesion: 0.14
Nodes (21): HitKind, SDL_Rect, attemptPlacement, drawCardRotated, drawHighlight, drawImageRotated, handleTouch, networkCanPlay (+13 more)

### Community 49 - "leaderboardService"
Cohesion: 0.23
Nodes (5): emptyPeriodStats(), getMonthStart(), getWeekStart(), leaderboardService, LeaderboardEntry

### Community 50 - "core_tests.cpp"
Cohesion: 0.31
Nodes (17): pair, sstream, placeCard, players_, start, timeline_, findMove(), main() (+9 more)

### Community 51 - "soundService.ts"
Cohesion: 0.15
Nodes (15): backgroundMusicTracks, cardFlipSound, clickSound, correctSound, dealCardSound, incorrectSound, initBackgroundMusic(), playSound() (+7 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, allowJs, experimentalDecorators, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "StatsPanel.tsx"
Cohesion: 0.15
Nodes (13): AchievementNotification(), AchievementNotificationProps, Bar(), pct(), StatsPanel(), StatsPanelProps, StatsTab, TABS (+5 more)

### Community 54 - "ref_vitest"
Cohesion: 0.14
Nodes (14): @firebase/rules-unit-testing, ref_node_fs, ref_node_path, ref_node_url, ref_vitest, DLC_DIR, cards, cppString() (+6 more)

### Community 55 - "dlcService"
Cohesion: 0.16
Nodes (4): DlcCatalogEntry, dlcService, readStorage(), writeStorage()

### Community 56 - "network_transport.cpp"
Cohesion: 0.18
Nodes (14): cstring, close, setNonblocking, again(), Kind, uint16_t, uint32_t, uint8_t (+6 more)

### Community 57 - "extract_sources.py"
Cohesion: 0.25
Nodes (16): json, lxml, bible_book_rows(), canonical_tokens(), chronology_rows(), clean(), is_existing(), jesus_rows() (+8 more)

### Community 58 - "NetworkView"
Cohesion: 0.12
Nodes (17): string, uint32_t, NetworkView, current, discard, drawCount, handCounts, names (+9 more)

### Community 59 - "MainMenuEnhanced.tsx"
Cohesion: 0.12
Nodes (4): MainMenuEnhanced(), MainMenuEnhancedProps, MODES, ROMAN

### Community 60 - "CardFlight"
Cohesion: 0.12
Nodes (16): cardHighlighted, updateCardHighlights, CardFlight, beginsAt, cardId, duration, faceDown, from (+8 more)

### Community 61 - "🔧 Correcciones Finales - Diseño Móvil"
Cohesion: 0.13
Nodes (14): ✅ 1. Badge del Contador de Cartas del Oponente, ✅ 2. Mostrar Número Real de Cartas, ✅ 3. Igualar Tamaño de Mazo y Descartes, ✅ 4. Ver Títulos Completos al Hacer Zoom, 📱 Cambios Aplicados (Segunda Iteración), ✅ Checklist de Verificación Post-Deploy, 🔧 Correcciones Finales - Diseño Móvil, En Desktop (+6 more)

### Community 62 - "dlcFormat.ts"
Cohesion: 0.20
Nodes (12): buildCatalogEntry(), DLC_BASE_PATH, DLC_PACK_COLORS, DlcCardEntry, isRecord(), isShortText(), MAX_CARDS_PER_PACK, MAX_PACK_DESCRIPTION_LENGTH (+4 more)

### Community 63 - "textTexture"
Cohesion: 0.15
Nodes (14): FontFace, SDL_Texture, clearTextCache, font, image, textTexture, trimImageCache, TextureInfo (+6 more)

### Community 64 - "server.ts"
Cohesion: 0.22
Nodes (12): ref_node_http, CARD_IMAGE_PATTERN, DLC_SCHEMA_VERSION, PACK_ID_PATTERN, PublishRequest, HttpError, MIME, readBody() (+4 more)

### Community 65 - "Frame"
Cohesion: 0.18
Nodes (12): Frame, data, kind, Framer, buffer_, feed, pop, Kind (+4 more)

### Community 66 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir, rootDir, skipLibCheck (+4 more)

### Community 67 - "gameStateService.ts"
Cohesion: 0.21
Nodes (10): gameStateService, SavedGameState, GameSession, GamePhase, GAME_OVER, LOBBY, MENU, PLAYING (+2 more)

### Community 68 - "PublishDialog.tsx"
Cohesion: 0.28
Nodes (12): getArtBitmap(), CardEditorProps, sha256Prefix(), StudioCard, StudioDraft, ImportDialogProps, CardCheck, dataSignature() (+4 more)

### Community 69 - "🔧 Fix: Scroll Vertical para Ver Cartas Completas"
Cohesion: 0.17
Nodes (11): 1. Contenedor Principal (GameBoard), 2. Contenedor de Mano del Jugador, 3. Scroll Interno de PlayerHand, 📝 Archivos Modificados, 📊 Espaciado Total Agregado, 🔧 Fix: Scroll Vertical para Ver Cartas Completas, 🚀 Para Subir, 🧪 Para Verificar (+3 more)

### Community 70 - "AudioSynth"
Cohesion: 0.22
Nodes (6): SDL_AudioDeviceID, SDL_AudioSpec, AudioSynth, actual_, device_, volume_

### Community 71 - "dlcService.ts"
Cohesion: 0.25
Nodes (7): DLC_CATALOG_URL, DlcCatalog, DlcPackManifest, packManifestUrl(), fetchJson(), InstalledPack, Listener

### Community 72 - "testAuthorityAndPrivacy"
Cohesion: 0.24
Nodes (9): cassert, iostream, applyNetworkView, drawPile_, setPlayerName, viewForPlayer, main(), testAuthorityAndPrivacy() (+1 more)

### Community 73 - "build_workbook.mjs"
Cohesion: 0.20
Nodes (8): body, data, header, headers, researched, sheet, table, ref_oai_artifact_tool

### Community 74 - "DlcPanel.tsx"
Cohesion: 0.39
Nodes (8): ACCENTS, DlcPanel(), DlcPanelProps, getRevision(), subscribe(), dlcCardToGameCard(), formatBytes(), packAssetUrl()

### Community 75 - "OnlineSetup.tsx"
Cohesion: 0.25
Nodes (6): inputStyle, normalizeGameCodeSuffix(), OnlineGameMode, OnlineSetup(), OnlineSetupProps, TurnBasedSetupProps

### Community 76 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, installCommand, outputDirectory, rewrites

### Community 77 - "Q: ¿Añadirías alguna mejora al port de Switch?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: ¿Añadirías alguna mejora al port de Switch?, Source Nodes

### Community 78 - "MenuEntry"
Cohesion: 0.50
Nodes (4): MenuAction, MenuEntry, action, label

## Knowledge Gaps
- **865 isolated node(s):** `ScoreBucket`, `SocialProfile`, `FriendsPanelProps`, `Tab`, `GameHistoryInput` (+860 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1043 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `App` connect `App` to `Frame`, `PlacementResult`, `main.cpp`, `AudioSynth`, `persistence.cpp`, `LdnWireless`, `SDL_Rect`, `drawText`, `CardFlight`, `Game`, `textTexture`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Why does `react` connect `App.tsx` to `gameService.ts`, `profileService`, `PublishDialog.tsx`, `package.json`, `deckService`, `draft.ts`, `importers.ts`, `DlcPanel.tsx`, `OnlineSetup.tsx`, `firebaseService.ts`, `StatsPanel.tsx`, `main.tsx`, `Card`, `types.ts`, `MainMenuEnhanced.tsx`, `cardRenderer.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Why does `Game` connect `Game` to `App`, `PlacementResult`, `main.cpp`, `testAuthorityAndPrivacy`, `game.cpp`, `game.hpp`, `persistence.cpp`, `core_tests.cpp`, `NetworkView`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **What connects `ScoreBucket`, `SocialProfile`, `FriendsPanelProps` to the rest of the system?**
  _865 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App` be split into smaller, more focused modules?**
  _Cohesion score 0.02531645569620253 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07511737089201878 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05827067669172932 - nodes in this community are weakly interconnected._
