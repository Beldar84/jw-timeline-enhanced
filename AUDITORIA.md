# Auditoría de JW Timeline Enhanced

| | |
|---|---|
| **Fecha** | 25/09/2026 |
| **Commit auditado** | `44a3b84` (rama `master`) |
| **Alcance** | App web (React 19 + Vite 6), reglas de Firestore, Cloud Functions, PWA/Service Worker, despliegue en Vercel, tests/CI, dependencias e higiene del repo. El port de Nintendo Switch solo se revisa donde se acopla a la web. |
| **Mapa del código** | `graphify-out/` (898 nodos, 1.858 aristas, 53 comunidades, sin ciclos de importación) |

---

## 0. Estado tras las correcciones (26/09/2026)

Decisión tomada: el tiempo real es un modo **entre amigos**, así que S-03 y F-02 se aceptan y quedan documentados en `firestore.rules` y en el README.

| ID | Estado | Qué se hizo |
|---|---|---|
| S-01 | ✅ Corregido | El dueño ya no puede añadirse solicitudes a sí mismo; aceptar exige que el otro se haya añadido antes. El email deja de guardarse en `users` y se borra de los perfiles antiguos al cargarlos. |
| S-02 | ✅ Corregido | `removesSelfFromList` exige estar en la lista y quitar exactamente tu UID. |
| S-03 | ➖ Aceptado | Modelo «entre amigos». |
| S-04 | 🟡 Mitigado | Solo cuentas registradas, puntuación coherente (`wins·100 + racha·10`), una partida por escritura, 15 s entre escrituras y nombre ≤ 30 caracteres. |
| S-05 | ✅ Corregido | Códigos `JW-XXXXXX` con `crypto.getRandomValues` (≈10⁹ combinaciones). Quien se une no puede tocar a los jugadores existentes; máximo 6; la sala se crea con el creador como anfitrión. |
| S-06 | ✅ Corregido | README reescrito con el modelo real; `createTurnBasedGame` y `sendGameInvitation` exigen amistad mutua. |
| S-07 | ✅ Corregido | Se añade exactamente el UID de quien escribe. |
| S-08 | ✅ Corregido | Límites de longitud en nombres, avatar, referencia de sala y claves permitidas en invitaciones; el cliente recorta los nombres a 30 caracteres. |
| S-09 | ✅ Corregido | Cabeceras de seguridad en `vercel.json` (sin CSP), eliminado el `define` de `GEMINI_API_KEY`, emails fuera de la consola. Clave de API restringida por URL de referencia (verificado: un origen ajeno recibe 403). App Check con reCAPTCHA Enterprise registrado y en el cliente, en modo supervisión. **Pendiente:** pulsar «Aplicar» en App Check cuando las métricas lo confirmen. |
| S-10 | ✅ Corregido | `npm audit` a 0 en la raíz y en functions; auditoría añadida al CI. |
| S-11 | 🟡 Parcial | Recuperar contraseña, fuentes servidas en local, email fuera de Firestore. **Pendiente:** política de privacidad y «Eliminar cuenta». |
| F-01 | ✅ Corregido | `allow list` separado para las partidas por turnos. |
| F-02 | ➖ Aceptado | Modelo «entre amigos». |
| F-03 | 🟡 Parcial | Se cierra la partida cuando se va el último humano y las salas llevan `expiresAt`. Las políticas TTL exigen facturación y el proyecto está en Spark, así que no se pueden activar. |
| F-05 | ⚠️ Nuevo | En producción no hay ninguna Cloud Function desplegada (plan Spark), así que **el modo por turnos no funciona**: crear una partida falla. Opciones: pasar a Blaze y desplegar `functions/`, u ocultar el modo en la interfaz. |
| F-06 | ✅ Corregido | Faltaban en producción tres índices compuestos (clasificación semanal y mensual, caducidad de turnos): la clasificación semanal y mensual fallaba. Desplegados el 26/09. |
| F-04 | ✅ Corregido | Imágenes renombradas a `.webp` (se invalida la caché antigua), caché de 7 días, `IMAGES_VERSION` en el SW; los DLC llevan hash en el nombre. |
| Q-01 | ✅ Corregido | `@types/react`, `@types/react-dom` y `strict: true`: 0 errores. |
| Q-02, Q-03 | ⏳ Pendiente | Refactor de la lógica duplicada, de `App.tsx` y de `firebaseService.ts`. |
| Q-04 | 🟡 Parcial | 7 tests de reglas nuevos (regresiones S-01…F-01; 13 en total) y tests de DLC, importador y mazos (de 14 a 26 tests unitarios). Pendiente: `gameService`. |
| Q-05 | 🟡 Parcial | `localStorage` protegido en el tutorial. Pendiente: ESLint. |
| P-01 | ✅ Corregido | Cartas 44 MB → 4,6 MB (WebP), reverso 3,8 MB → 21 KB, logo 2,6 MB → 34 KB. Los reversos con año (42 MB) ya no se publican en la web. |
| P-02 | ⏳ Pendiente | Carga diferida de la parte online. |
| P-03 | ✅ Corregido | SW reescrito (cachés de app, imágenes y DLC separadas), iconos 192/512/maskable. |
| P-04 | ✅ Corregido | Cinzel y EB Garamond en WOFF2 local (208 KB). |
| H-01 | ✅ Corregido | 20 documentos movidos a `docs/historial/`; README y `docs/DLC.md` nuevos. |
| H-02 | 🟡 Parcial | Scripts antiguos eliminados; `outputs/` se conserva (es la fuente del importador). |
| H-03 | ✅ Corregido | `switch-port/romfs/` propio con los PNG y las fuentes; la web ya no los despliega. |

> Reglas verificadas con el emulador (13/13 tests) y desplegadas en producción el 26/09/2026, junto con los índices. Comprobado después en https://jw-timeline.vercel.app que la clasificación y la lista de amigos siguen funcionando.

## 1. Resumen ejecutivo

El juego está bien resuelto en lo visible: compila, los 14 tests pasan, la barajada es correcta (Fisher-Yates), las reglas de colocación coinciden en todas las implementaciones y el modo por turnos tiene un diseño de servidor con autoridad bien pensado. **El problema está en la capa online de «plan Spark»**: para prescindir de Cloud Functions, las amistades, las partidas en tiempo real y la clasificación pasaron a escribirse directamente desde el cliente, y las reglas de Firestore que las protegen tienen huecos explotables. El README sigue describiendo el modelo anterior («todo se valida con Cloud Functions»), así que a día de hoy la documentación da una sensación de seguridad que el código no tiene.

### Hallazgos por severidad

| Severidad | Nº | IDs |
|---|---|---|
| Alta | 4 | S-01, S-02, S-03, P-01 |
| Media | 12 | S-04, S-05, S-06, S-11, F-01, F-02, Q-01, Q-02, Q-03, Q-04, P-02, H-01 |
| Baja | 11 | S-07, S-08, S-09, S-10, F-03, F-04, Q-05, P-03, P-04, H-02, H-03 |

### Las 5 acciones que más aportan

1. **Parchear las reglas de amistad (S-01, S-02, S-07)**: hoy cualquier usuario registrado puede hacerse «amigo» de otro sin su permiso y leer su **email**, o vaciarle la lista de amigos. Arreglo de reglas de ~20 líneas (propuesta en §3) y sacar el email del documento `users`.
2. **Decidir el modelo online (S-03, S-06, F-01, Q-02)**: o se activa el backend autoritativo que **ya existe** en `functions/src/index.ts` (requiere plan Blaze), o se asume que el tiempo real es «entre amigos, sin antitrampas», se borra el código muerto y se documenta.
3. **Convertir las imágenes a WebP (P-01)**: 92 MB de PNG → ~8–9 MB estimados (medido −92 % en una muestra). El reverso (3,8 MB) y el logo (2,6 MB) se descargan en la primera visita.
4. **Instalar `@types/react` y `@types/react-dom` y activar `strict` (Q-01)**: hoy `npm run typecheck` no comprueba ningún componente. Lo probé: con los tipos instalados solo aparecen 3 errores.
5. **Limpiar la documentación (H-01)**: 21 archivos `.md/.txt` de sesiones antiguas en la raíz y un README que describe una arquitectura que ya no es la real.

### Comprobaciones ejecutadas

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | ✅ 0 errores (pero ver Q-01: React está tipado como `any`) |
| `tsc --strict` con `@types/react` instalado | 3 errores (App.tsx:571, PlayerHand.tsx:176, Timeline.tsx:80) |
| `npm test` | ✅ 11/11 (5 archivos) |
| `npm --prefix functions test` / `build` | ✅ 3/3 · compila |
| `npm run build` | ✅ 1,7 s · JS inicial ≈ 300 KB gzip |
| `npm audit --omit=dev` (raíz) | ✅ 0 vulnerabilidades |
| `npm audit --omit=dev` (functions) | ⚠️ 1 alta (`fast-xml-parser`), 3 moderadas (`qs`…) |
| `npm run test:rules` | ⛔ No ejecutado: el emulador de Firestore no se pudo descargar desde el entorno de la auditoría. Los hallazgos de reglas se verificaron leyendo las reglas; las pruebas de concepto se convirtieron en tests de regresión en `firestore.rules.test.ts`. |

---

## 2. Qué está bien

- **Reglas con denegación por defecto** y subcolecciones `hands/` y `private/` cerradas; el modo por turnos guarda el mazo en el servidor y cada mano solo es legible por su dueño.
- **Cloud Functions** con validación de entrada (`text()`, `integer()`), transacciones, códigos de sala con `crypto.randomInt` y TypeScript `strict`.
- **`joinGame` usa transacción** para evitar que dos jugadores se pisen al entrar a la vez; la presencia por latidos con árbitro determinista está bien razonada.
- **Barajado Fisher-Yates** (`utils/shuffle.ts`) sustituyendo el `sort(() => Math.random() - 0.5)` sesgado.
- **Reglas del juego consistentes**: `canPlaceCard` admite empates (15 años compartidos por 32 cartas) igual en web, Functions y Switch.
- **CI** que ejecuta typecheck, tests, tests de reglas con emulador y build en cada push.
- **Sin secretos en el repo** (la config web de Firebase es pública por diseño) y sin ciclos de importación.

---

## 3. Seguridad

### S-01 · Alta · Amistad sin consentimiento → lectura del email de cualquier usuario

**Evidencia:** `firestore.rules:33-36` (`addsSelfAsAcceptedFriend`), `:58` (`get` por `mutualFriend`), `:66-71` (el dueño puede escribir libremente su propio `friendRequests`), `services/firebaseService.ts:391-400` (el doc `users` guarda `email`).

La regla de aceptación comprueba que el solicitante aparezca en el `friendRequests` **del que acepta**, pero ese campo lo controla el propio atacante. Secuencia (Mallory → Alice):

1. Mallory escribe `users/mallory.friendRequests = ['alice']` (permitido: es su documento).
2. Mallory añade `'mallory'` a `users/alice.friends` → `addsSelfAsAcceptedFriend` pasa.
3. Mallory añade `'alice'` a su propio `friends`.
4. Ya son «amigos mutuos»: Mallory hace `get users/alice` y obtiene **email**, `notificationToken`, lista de amigos y solicitudes. También puede enviarle invitaciones de partida.

Los UID no son secretos: aparecen en `leaderboard` (lectura pública) y en `publicProfiles`. Por tanto, **cualquier cuenta registrada puede extraer el email de cualquier jugador de la clasificación**.

**Recomendación:** que el dueño solo pueda *quitar* entradas de su `friendRequests` (las altas solo las hace el remitente) y dejar de guardar el email en `users` (Firebase Auth ya lo tiene). Si hace falta, moverlo a `users/{uid}/private/account` con `read: if owns(uid)`. Cuando todas las cuentas tengan `publicProfiles`, eliminar el `get` por `mutualFriend` y el fallback `loadLegacySocialProfile` (`firebaseService.ts:132`).

```js
// Propuesta: listas que solo cambian en exactamente "yo"
function addsSelfToList(field) {
  return signedIn()
    && onlyChanges([field])
    && !(request.auth.uid in resource.data[field])
    && request.resource.data[field].size() == resource.data[field].size() + 1
    && request.resource.data[field].toSet() == resource.data[field].toSet().union([request.auth.uid].toSet());
}

function removesSelfFromList(field) {
  return signedIn()
    && onlyChanges([field])
    && request.auth.uid in resource.data[field]
    && request.resource.data[field].toSet() == resource.data[field].toSet().difference([request.auth.uid].toSet());
}

// En match /users/{userId}, rama del dueño: friendRequests solo puede encoger
owns(userId)
  && onlyChanges([...mismos campos...])
  && resource.data.friendRequests.toSet().hasAll(request.resource.data.friendRequests)
```

### S-02 · Alta · Cualquier usuario puede borrar amigos de otra cuenta

**Evidencia:** `firestore.rules:25-31` y `:74`. `removesSelfFromList` exige que el tamaño baje en 1 y que el UID del atacante *no* esté en la lista resultante, pero **no exige que estuviera antes**. Un tercero puede quitar cualquier elemento de `users/{víctima}.friends`, uno por escritura, hasta vaciarla. Se corrige con la versión de `removesSelfFromList` de S-01.

### S-03 · Alta · Partidas en tiempo real sin autoridad: se ven las manos ajenas y se puede reescribir la partida

**Evidencia:** `firestore.rules:168-178`, `services/gameService.ts:109-120` (`persistState` sube el `GameState` completo con `updateDoc`).

El documento `realtimeGames/{id}` contiene `deck` y `players[].hand` de todos, y cualquier participante puede escribir **cualquier campo**. Un jugador con las DevTools abiertas puede:

- ver las cartas de los demás y el orden del mazo;
- declararse ganador, jugar fuera de turno o cambiar `timeline`;
- expulsar a otros (`participantAuthIds`, `hostId`, `createdBy`).

Los tests de reglas no lo detectan porque siembran las manos en `hands/{uid}`, que el cliente real no usa (ver Q-04). Y `functions/src/index.ts:393-600` ya implementa la versión segura (`createRealtimeGame`, `joinRealtimeGame`, `makeRealtimeMove`, `leaveRealtimeGame`…), pero el cliente no la llama.

**Recomendación:** elegir un modelo.
- **Competitivo:** activar Blaze, conectar el cliente a las callables existentes y dejar a los clientes solo el latido (`lastSeenAt.<uid>`). Blaze mantiene una cuota gratuita; conviene fijar una alerta de presupuesto.
- **Casual en Spark:** asumir que en Spark no se pueden ocultar las manos y documentarlo. Aun así, limitar las escrituras: campos inmutables (`hostId`, `createdBy`, `participantAuthIds` salvo auto-baja) y solo el jugador en turno puede mover.

### S-04 · Media · Clasificación falsificable

**Evidencia:** `firestore.rules:88-108`, `services/firebaseService.ts:791-830`. El cliente calcula y escribe su propia puntuación, y la regla solo valida tipos. Un documento bien formado con `score: 1e12` pasa, y también un `name` de miles de caracteres o una cuenta anónima (el cliente lo impide, las reglas no). El test `prevents clients from forging competitive scores` pasa por un motivo equivocado: el documento que prueba tiene la forma incorrecta, no una puntuación falsa.

**Recomendación:** con Blaze, derivar la clasificación de `competitiveStats` (lo escribe `recordCompetitiveResults`). En Spark, poner límites: `name.size() <= 24`, `sign_in_provider != 'anonymous'`, `updatedAt == request.time`, un intervalo mínimo entre escrituras, `gamesPlayed` que solo suba de 1 en 1 y `score == wins * 100 + bestStreak * 10`. No elimina las trampas, pero las acota.

### S-05 · Media · Salas enumerables y datos de otros jugadores reescribibles al unirse

**Evidencia:** `services/gameService.ts:35-38` (`JW-` + 4 dígitos con `Math.random`: 9.000 códigos), `firestore.rules:158-163` (cualquier sesión, incluso anónima, puede leer una sala en `LOBBY`), `:170-177` (al unirse solo se comprueba que `players` crezca en 1, no que las entradas anteriores sigan igual).

Con 9.000 lecturas se encuentran todas las salas abiertas; un recién llegado puede cambiar el nombre o el `id` del anfitrión en el mismo `update` con el que se une. **Recomendación:** códigos de 6 caracteres con `crypto.getRandomValues` (como ya hace `generateGameCode` en Functions) y exigir en la regla que `players[0..n-1]` no cambie (o guardar los jugadores como mapa `players.<uid>` y limitar `affectedKeys` a la propia clave).

### S-06 · Media · Documentación y backend describen un modelo de seguridad que no está activo

**Evidencia:** `README.md` («Las jugadas online, amistades, invitaciones, marcadores… se validan mediante Cloud Functions… los clientes solo pueden escribir su progreso privado…»), commits `3491c4a` («Seguridad y lógica online autoritativa») → `85b8732` («Restaura amigos e invitaciones en Firebase Spark»).

Además, `createTurnBasedGame` (`functions/src/index.ts:847-850`) solo comprueba la lista de amigos **del creador**, que este controla, así que cualquiera puede retar a cualquiera. **Recomendación:** actualizar el README con el modelo real y, en la función, exigir amistad en ambos sentidos.

### S-07 · Baja · Inyección de UID ajenos en listas

`addsSelfToList` (`firestore.rules:17-23`) no exige que el actor no estuviera ya en la lista: quien ya figura en `friendRequests` puede añadir cualquier otro UID. Lo corrige la propuesta de S-01.

### S-08 · Baja · Textos sin límites de longitud (suplantación y abuso)

`users.name`, `publicProfiles.name`, `leaderboard.name`, `gameInvitations.fromUserName` y `players[].name` no tienen límite de tamaño y el nombre del remitente de una invitación es libre (se puede firmar como «Administrador»). React escapa el texto, así que no hay XSS, pero conviene añadir `is string && size() <= 24` y, en las invitaciones, leer el nombre de `publicProfiles` en lugar de confiar en el que manda el cliente.

### S-09 · Baja · Endurecimiento de la plataforma

- **App Check** no está activado; con autenticación anónima abierta, cualquier script puede usar el proyecto. Activarlo (reCAPTCHA Enterprise) y restringir la API key por referrer en Google Cloud.
- **Cabeceras** en `vercel.json`: faltan `Content-Security-Policy`, `frame-ancestors`/`X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`.
- **`vite.config.ts:31-33`** define `process.env.GEMINI_API_KEY`, un resto de la plantilla de AI Studio. Hoy no se usa, pero si algún día se añade esa variable en Vercel y el código la referencia, la clave acabaría en el bundle público. Eliminarlo.
- **Logs con datos personales**: `firebaseService.ts:224, 253, 274, 306, 1236` escriben emails en la consola del navegador.

### S-10 · Baja · Dependencias

- Functions (producción): `fast-xml-parser` alta (GHSA-8r6m-32jq-jx6q) y `qs` moderada, ambas transitivas de `firebase-admin`. Se arreglan con `npm audit fix`.
- Raíz (solo desarrollo): 3 altas y 3 moderadas en la cadena de Vite y Vitest (`postcss`, `nanoid`, `browserslist`). No llegan a producción, pero conviene actualizar.
- Añadir `npm audit --omit=dev --audit-level=high` al CI.

### S-11 · Media · Privacidad (RGPD)

La app guarda email y nombre de usuarios registrados, pero no tiene política de privacidad, forma de borrar la cuenta ni recuperación de contraseña. Además, Google Fonts se carga desde el CDN de Google, lo que envía la IP del visitante (las fuentes ya están en local, en `public/switch/`). **Recomendación:** página de privacidad, botón «Eliminar cuenta» (borrar `users`, `publicProfiles`, `leaderboard`, `userStats` y `deleteUser`), `sendPasswordResetEmail` y fuentes servidas en local.

---

## 4. Funcionamiento y fiabilidad

### F-01 · Media · El listado de partidas por turnos probablemente siempre llega vacío

**Evidencia:** `firestore.rules:137-140` y `services/firebaseService.ts:1064-1079`. La consulta filtra por `playerIds array-contains` y `status`, pero la regla de lectura también exige `deck.size() == 0 && playerHands.size() == 0`, y **una consulta no puede garantizar esas condiciones**. Firestore rechaza la consulta entera cuando la regla no es demostrable a partir de sus filtros. El error se captura y se devuelve `[]`, así que el fallo no se ve. *Estado: probable, no ejecutado.* Añadir un test de emulador con `getDocs(query(...))`.

**Arreglo:** separar `get` y `list`, con `allow list: if signedIn() && request.auth.uid in resource.data.playerIds`. Functions ya escribe siempre `deck: []` y `playerHands: {}`. Además, si el proyecto sigue en Spark, `createTurnBasedGame` falla y la interfaz solo muestra un error genérico. Conviene detectarlo y ocultar el modo.

### F-02 · Media · Actualizaciones perdidas en tiempo real

`persistState` (`gameService.ts:109-120`) sobrescribe el estado completo con `updateDoc`, sin transacción ni control de versión. Si coinciden el turno de IA del anfitrión, la baja por falta de latido y la jugada de un humano, gana la última escritura con un estado local desfasado (cartas duplicadas o perdidas, turnos saltados). **Recomendación:** `runTransaction` con un campo `version` que se incrementa, o mover las jugadas a Functions (S-03).

### F-03 · Baja · Partidas huérfanas y datos que crecen sin límite

- `applyDeparture` (`gameService.ts:270-300`) no hace nada cuando se va el último humano de una partida con bots (`remainingHumanPlayers.length === 0`): el documento queda en `PLAYING` para siempre.
- `realtimeGames`, `gameInvitations` (con `delete: false`) y `gameHistory` no tienen limpieza. Configurar **TTL de Firestore** sobre `expiresAt`/`updatedAt`.

### F-04 · Baja · Las imágenes actualizadas no llegan a los usuarios que ya visitaron la web

`vercel.json` sirve `/images/*` con `max-age=31536000, immutable`, pero los nombres no llevan hash (`JW Timeline 20.png`) y el SW usa cache-first. Las imágenes del tutorial cambiaron el 11/07, y quien ya las tenía seguirá viendo las antiguas durante meses. **Recomendación:** nombres con hash o versión (`?v=`), o cambiar el nombre del archivo al editarlo.

---

## 5. Calidad del código

### Q-01 · Media · El typecheck no comprueba la interfaz

`package.json` no incluye `@types/react` ni `@types/react-dom`. Con React 19 eso hace que `react` se resuelva como `any`, y todas las props de los componentes quedan sin comprobar (`tsc --strict` da 1.685 errores, de los que 1.416 son TS7026 «JSX implícitamente any»). Además, `tsconfig.json` no tiene `strict`.

**Verificado:** con los tipos instalados, `tsc` da 0 errores y `tsc --strict` solo 3:
- `App.tsx:571` — `profile` puede ser `null`
- `components/PlayerHand.tsx:176` y `components/Timeline.tsx:80` — `RefObject<HTMLDivElement | null>`

Se arregla en menos de una hora.

### Q-02 · Media · Lógica duplicada y dos backends que divergen

- `canPlaceCard` y el reparto existen en 4 sitios: `utils/timelineRules.ts`, `functions/src/gameLogic.ts`, la lógica de tiempo real en `gameService.ts` y `switch-port/source/game.cpp`. La IA de `App.tsx` tiene su propia lógica de errores.
- `functions/src/index.ts` (1.129 líneas) incluye unas 600 líneas de tiempo real y amistades que el cliente no usa, con otro formato de código de sala.
- **Recomendación:** un módulo `shared/game-rules.ts` usado por web y Functions (Functions ya compila `../data/cards.ts` y `../types.ts`, así que el patrón existe). Y, según lo que se decida en S-03, borrar o conectar el código muerto.

### Q-03 · Media · Componentes y servicios demasiado grandes

- `App.tsx`: 1.181 líneas, 37 `useState`, 13 `useEffect`. Es el nodo más conectado del grafo (115 aristas).
- `firebaseService.ts`: 1.270 líneas que mezclan autenticación, perfil, amistades, invitaciones, estadísticas, clasificación, modo por turnos y notificaciones.
- **Recomendación:** extraer `useLocalGame`, `useOnlineGame` y `useTurnBasedGame`, y dividir el servicio en `auth`, `social`, `leaderboard` y `turnBased`. Conviene hacerlo después de Q-01, para que el compilador detecte lo que se rompa.

### Q-04 · Media · Tests escasos y en parte engañosos

- 14 tests en total, todos sobre funciones puras. No hay ninguno para `gameService.ts` (el código más frágil: presencia, abandonos, turnos de IA), `firebaseService.ts` ni los componentes.
- Los tests de reglas usan un modelo de datos distinto al real: las manos van en `hands/` y el cliente las guarda en `players[].hand`. Además, uno de ellos pasa por un motivo equivocado (S-04).
- **Recomendación:** tests de regresión de reglas (ya añadidos en `firestore.rules.test.ts`) y tests de `applyDeparture` y del turno con Firestore simulado.

### Q-05 · Baja · Estilo y ruido

- No hay ESLint (`eslint-plugin-react-hooks` detectaría dependencias de efectos).
- 86 llamadas `console.*` en código de producción.
- `requestNotificationPermission` guarda el token falso `'local-notifications-enabled'` en Firestore.
- `Tutorial.tsx:151` usa `localStorage` sin `try/catch`.

---

## 6. Rendimiento y PWA

### P-01 · Alta · 92 MB de imágenes en PNG

`public/images/cards`: 224 PNG de 508×768, con una media de 382 KB (85 MB en total). `card-back.png` ocupa 3,8 MB (1024×1536) y `logo.png` 2,6 MB (1024×1024). Ambos se **precachean al instalar el SW** (`public/sw.js:7-12`), y el logo se muestra a 288 px en el menú. En una muestra de 14 imágenes, WebP con calidad 80 redujo el tamaño de **11,7 MB a 0,9 MB (−92 %)**: el reverso pasó a 195 KB y el logo a 171 KB. En móvil con datos es el cambio que más se notará.

**Recomendación:** script de conversión (`sharp` o `cwebp`), `<img>` con `width`/`height` y `srcset` para la vista en miniatura y el zoom, y regenerar `data/cards.ts`.

### P-02 · Media · Todo el online se descarga aunque se juegue en local

El bundle inicial incluye Firestore (151 KB gzip), Auth (25 KB) y todos los paneles (el `index` pesa 113 KB gzip), aunque se juegue en local o sin conexión. **Recomendación:** `React.lazy` para `FriendsPanel`, `LeaderboardPanel`, `OnlineSetup`, `OnlineLobby`, `TurnBasedGamesPanel`, `AuthPanel` y `StatsPanel`, e `import()` dinámico de `firebaseService` y `gameService`.

### P-03 · Baja · Service Worker y manifest

- Todo va en una sola caché (`jw-timeline-v10`): al subir la versión se borran también las imágenes y hay que volver a descargarlas. Separar `images-v1` de `app-vN`.
- Los JS/CSS con hash se acumulan en la caché hasta el siguiente cambio de versión.
- Hay dos listeners `message` duplicados, y `CACHE_CARDS` ya no lo usa nadie (`App.tsx:43-46` dice que no se precachean).
- El manifest declara el icono como `sizes: "any"` con un PNG de 2,6 MB. Faltan iconos de 192 y 512 px y `purpose: "maskable"`, lo que afecta a la instalación en Android y a Lighthouse.

### P-04 · Baja · Fuentes externas que bloquean el renderizado

Google Fonts se carga con `<link rel="stylesheet">` en `index.html:16`. Servir Cinzel y EB Garamond en local en WOFF2 (los TTF ya están en `public/switch/`) también resuelve la parte de fuentes de S-11.

---

## 7. Higiene del repositorio

### H-01 · Media · Documentación obsoleta y contradictoria

En la raíz hay 21 `.md/.txt` de sesiones de enero (`FIX_*`, `CAMBIOS_*`, `RESUMEN_*`, `LEEME_PRIMERO.txt`, `LISTO_PARA_USAR.md`, `ARQUITECTURA.md`…) que describen versiones que ya no existen. `GUIA_DEPLOY_VERCEL.md` recomienda hacer público el repo. **Recomendación:** mover el historial a `docs/historial/` (o borrarlo, que ya está en git) y dejar `README.md` y un `ARQUITECTURA.md` actualizado con el modelo de seguridad real (S-06).

### H-02 · Baja · Restos en el repositorio

- `download-images.sh` y `download_all_images.py` apuntan a `postimg.cc` con nombres de archivo antiguos (`card-1.png`), y `copiar-logo-reverso.sh` es un script puntual.
- `outputs/jw-timeline-investigacion/` (18 archivos de investigación) y `cartas-jw-timeline.xlsx` están versionados junto al código.
- `.git` ocupa 104 MB, sobre todo por las imágenes. Si se convierten a WebP, valorar Git LFS o un repo de assets aparte.
- `graphify-out/` (2,5 MB) no está versionado: añadirlo a `.gitignore` o versionarlo, según prefieras.

### H-03 · Baja · El port de Switch arrastra la web entera

`switch-port/Makefile:33` usa `ROMFS := ../public`, así que el `.nro` (107 MB) incluye `sw.js`, el CSS web, el manifest y todos los PNG. Y al revés, las fuentes de la Switch (`public/switch/`, 2,3 MB) se publican en Vercel. **Recomendación:** generar `switch-port/romfs/` con solo lo necesario, a partir de `tools/generate_card_data.mjs`.

### Nota fuera de alcance

Si alguna ilustración o elemento gráfico de las cartas procede de publicaciones de jw.org, sus condiciones de uso no permiten redistribuirlo en apps de terceros. Conviene confirmar el origen antes de difundir la app públicamente.

---

## 8. Plan de acción sugerido

| # | Acción | IDs | Esfuerzo |
|---|---|---|---|
| 1 | Parche de reglas de amistad + sacar `email` de `users` + PoC como test de regresión | S-01, S-02, S-07, Q-04 | 1–2 h |
| 2 | `@types/react`, `strict`, arreglar 3 errores, ESLint con react-hooks | Q-01, Q-05 | 1 h |
| 3 | Imágenes a WebP + iconos PWA 192/512 + cachés separadas en el SW | P-01, P-03, F-04 | 2–3 h |
| 4 | Límites en clasificación, nombres y lobby; regla `list` de partidas por turnos | S-04, S-05, S-08, F-01 | 2 h |
| 5 | **Decisión Spark/Blaze** para el online y limpieza del camino que se descarte | S-03, S-06, Q-02, F-02 | 1 día (Blaze) / 2 h (documentar y limitar) |
| 6 | README y docs al día; mover historial; limpiar scripts y `outputs/` | H-01, H-02 | 1 h |
| 7 | Code-splitting de lo online + fuentes locales | P-02, P-04 | 2 h |
| 8 | App Check, cabeceras, `npm audit fix` en functions, auditoría en CI | S-09, S-10 | 1 h |
| 9 | Privacidad: política, borrar cuenta, recuperar contraseña | S-11 | 3 h |
| 10 | Refactor de `App.tsx`/`firebaseService.ts` + tests de `gameService` | Q-03, Q-04 | 1–2 días |

---

*Método: grafo de conocimiento con Graphify (AST, 81 archivos de código) para ubicar los núcleos y las dependencias; lectura dirigida de reglas, servicios y Functions; ejecución de typecheck, tests, build, `tsc --strict` y `npm audit` en una copia limpia (`npm ci`); medición de imágenes y bundle. Limitaciones: no se pudo ejecutar el emulador de Firestore; no se consultó el estado real del proyecto en Firebase (plan, Functions desplegadas, App Check).*
