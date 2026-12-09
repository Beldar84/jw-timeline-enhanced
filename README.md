# JW Timeline Enhanced

Juego de cartas de cronología bíblica (React 19 + Vite, PWA) con partidas locales,
contra la IA, modo estudio, partidas en tiempo real entre amigos, partidas por
turnos y **expansiones descargables (DLC)**. Incluye además un port nativo para
Nintendo Switch.

## Desarrollo

Requisitos: Node.js 22 y npm.

```bash
npm install
npm run dev        # juego en http://localhost:3000
npm run studio     # Estudio de expansiones en http://127.0.0.1:5180
```

## Comprobaciones

```bash
npm run typecheck      # TypeScript en modo strict
npm test               # tests unitarios (incluye la validación de public/dlc)
npm run build
npm ci --prefix functions && npm --prefix functions run build && npm --prefix functions test
npm run test:rules     # reglas de Firestore con el emulador (requiere Java 21+)
```

GitHub Actions ejecuta todo lo anterior, más `npm audit`, en cada `push` a
`master` y en cada pull request.

## Expansiones (DLC)

Las cartas nuevas se crean con el **Estudio** (`npm run studio`): importas filas
de tu Excel o CSV, añades una ilustración a cada carta y el estudio compone la
imagen con el mismo marco que el mazo base. Al publicar se escriben los archivos
en `public/dlc/` y basta con hacer `git push` para que Vercel los sirva. Los
jugadores los descargan desde **Menú → Expansiones** y quedan guardados para
jugar sin conexión.

Guía completa: [docs/DLC.md](docs/DLC.md).

## Modelo de seguridad

El proyecto funciona en el plan gratuito de Firebase (Spark), así que casi todo
se escribe desde el cliente y las reglas de `firestore.rules` validan cada cambio:

| Qué | Cómo se protege |
|---|---|
| Cuentas y perfiles | Cada usuario solo edita su documento. El email ya no se copia a Firestore (Firebase Auth lo guarda). |
| Amistades | Solo puedes añadirte a las solicitudes de otro, aceptar a quien te lo pidió o quitarte tú mismo de una lista. |
| Invitaciones | Solo entre amigos mutuos. |
| Clasificación | Cada cuenta registrada escribe su propia fila; las reglas exigen coherencia, una partida por escritura y 15 s entre escrituras. **No es a prueba de trampas.** |
| Tiempo real | Partidas **entre amigos**: los participantes confían entre sí (el estado completo, manos incluidas, está en el documento de la sala). Los códigos de sala tienen 6 caracteres aleatorios. |
| Por turnos | Lo gestionan exclusivamente las Cloud Functions (`functions/`), con mazo y manos ocultos. Requiere desplegar Functions, lo que necesita el plan Blaze: **en Spark este modo no funciona**. |
| Clave de API web | Restringida en Google Cloud a las URLs de referencia de la web (`jw-timeline.vercel.app`, `jw-timeline-enhanced.vercel.app`, los dominios de Firebase Hosting, `localhost:3000`, `127.0.0.1:3000` y `localhost:4173`) y a las 24 APIs de Firebase. Si se añade un dominio, hay que añadirlo en Credenciales, en Authentication → Dominios autorizados y en la clave de reCAPTCHA. |
| App Check | reCAPTCHA Enterprise (`services/firebaseClient.ts`) registrado en **modo supervisión**. Cuando las métricas de App Check → APIs muestren casi todo el tráfico verificado, pulsar «Aplicar» en Cloud Firestore y Authentication. |

Las políticas TTL de Firestore (borrado automático de salas e invitaciones caducadas) necesitan facturación. El cliente ya escribe `expiresAt` en las salas en tiempo real, así que con Blaze bastaría con añadir a `firestore.indexes.json`:

```json
"fieldOverrides": [
  { "collectionGroup": "gameInvitations", "fieldPath": "expiresAt", "ttl": true, "indexes": [] },
  { "collectionGroup": "realtimeGames", "fieldPath": "expiresAt", "ttl": true, "indexes": [] }
]
```

Publicar reglas, índices y Functions:

```bash
npx firebase-tools@15.23.0 deploy --project jwtimeline-d2eb1 --only firestore:rules,firestore:indexes
npx firebase-tools@15.23.0 deploy --project jwtimeline-d2eb1 --only functions   # solo con plan Blaze
```

## Estructura

```text
App.tsx, components/, services/, utils/   Juego (React)
data/cards.ts                             Mazo base (112 cartas, IDs 1–112)
public/images/                            Imágenes WebP del juego, iconos PWA
public/fonts/                             Cinzel y EB Garamond (subconjunto latino, OFL)
public/dlc/                               Expansiones publicadas (las genera el estudio)
public/sw.js                              Service Worker (cachés de app, imágenes y DLC)
studio/                                   Estudio de expansiones (solo desarrollo)
dlc-src/                                  Borradores e ilustraciones originales de los DLC
functions/                                Cloud Functions (modo por turnos)
switch-port/                              Port para Nintendo Switch (romfs/ con los PNG originales)
docs/                                     Guías; docs/historial/ guarda notas antiguas
```

### Cambiar una imagen del mazo base

Los originales en PNG están en `switch-port/romfs/images/cards/` (los usa la
Switch). La web usa copias WebP en `public/images/cards/<id>.webp`. Si cambias una
ilustración, regenera su WebP y sube `IMAGES_VERSION` en `public/sw.js` para que
los dispositivos que ya la tenían en caché descarguen la nueva:

```bash
python3 -c "from PIL import Image; Image.open('switch-port/romfs/images/cards/JW Timeline 20.png').convert('RGB').save('public/images/cards/20.webp', quality=82, method=5)"
```

## Nintendo Switch

Port homebrew nativo con el mazo completo, partidas locales, IA, modo estudio,
controles Joy-Con/táctiles y guardado en SD. Consulta
[switch-port/README.md](switch-port/README.md). Los DLC son, por ahora,
exclusivos de la versión web.
