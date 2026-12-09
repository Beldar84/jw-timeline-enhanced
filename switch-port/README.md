# JW Timeline para Nintendo Switch

Port homebrew nativo de JW Timeline para Nintendo Switch 1. El resultado de la
compilación es `JW-Timeline.nro`, pensado para ejecutarse desde Homebrew Menu.

## Funciones incluidas

- El mazo completo de 112 cartas, igual que la versión web actual.
- Partidas locales para entre dos y seis jugadores.
- Partidas inalámbricas locales directas entre dos Switch, sin router,
  punto de acceso externo ni Internet, mediante LDN y sockets TCP.
- Partidas contra IA con cuatro dificultades.
- Modo estudio con fechas visibles y sin carta de penalización.
- Joy-Con, mando Pro y pantalla táctil.
- Interfaz 16:9 inspirada en la versión web: mesa oscura, paneles de pergamino,
  eje dorado, cartas con fecha independiente y mano en abanico.
- Teclado de Switch para cambiar los nombres.
- Sonidos generados localmente.
- Guardado automático después de cada jugada offline. Las partidas inalámbricas
  no se escriben en `game.sav` ni modifican `stats.sav`.
- Reanudación de partidas y estadísticas persistentes en la SD.

Los modos de juego comienzan directamente con el mazo completo. La pantalla de
selección de mazos permanece desactivada, igual que en la versión web.

El port no usa Internet. Firebase, cuentas, amistades, marcadores en línea y
partidas por Internet no forman parte de esta versión nativa.

## Jugar entre dos Switch sin router

Instala el mismo NRO en ambas consolas y abre `INALÁMBRICO LOCAL`. En una,
elige `CREAR SALA DIRECTA`; en la otra, `BUSCAR SALA CERCANA`, selecciona el
anfitrión y pulsa `UNIRSE`. Ambos pueden editar su nombre antes de entrar. El
anfitrión verá al segundo jugador en la sala y elegirá `COMENZAR CON 2`. B
permite cancelar la búsqueda o abandonar la sala. Si LDN o los sockets locales
no están disponibles, se muestra el error y no se simula una conexión offline.

Cada consola muestra su propia mano incluso durante el turno contrario. Solo
el dueño del turno puede colocar; ambos ven la carta jugada, el resultado y el
Timeline/descarte. El anfitrión mantiene el estado completo y valida jugador,
turno, carta, posición y revisión; a la otra consola solo envía su mano, cartas
públicas y conteos. Nunca se envía el orden del mazo ni la mano contraria. Una
reposición se muestra únicamente al propietario. No hay pantalla de «pasar la
consola», IA, guardado ni estadísticas offline durante la partida inalámbrica.
Al terminar, `VOLVER AL MENU` permite crear o buscar otra sala.

LDN usa el `LocalCommunicationId` del NACP del título que ejecuta el NRO.
Por eso ambas Switch deben usar un entorno de ejecución/title override cuyo
NACP proporcione un identificador compatible; dos títulos anfitriones distintos
pueden impedir que se encuentren o se unan. El código usa el ID derivado por
libnx (`-1`) y el servicio de usuario `ldn:u`; no fuerza un ID arbitrario ni
requiere privilegios `ldn:s`. La compatibilidad efectiva de LDN, la conexión,
latencia y la desconexión deben validarse en dos consolas físicas: las pruebas
de host y la compilación NRO no sustituyen esa prueba de radio.

Los recursos que se empaquetan en el `.nro` viven en `romfs/`: las ilustraciones
PNG de las cartas (anverso y reverso con año), el reverso, el logo y las fuentes.
La versión web usa sus propias copias WebP en `public/images/`, así que el `.nro`
ya no arrastra el Service Worker, el CSS ni los paquetes DLC de la web. Los DLC
son, por ahora, exclusivos de la versión web.

El menú incluye un tutorial interactivo de práctica. Su partida se crea solo en
memoria: no reemplaza `game.sav` ni altera estadísticas. Se puede repetir y salir
en cualquier momento con B. Los ajustes están disponibles desde el menú y la
pausa; volumen, tamaño de texto y reducción de animaciones se guardan aparte en
`settings.sav`.

`design-preview.html` permite revisar en el navegador la composición del menú y
del tablero a 1280×720. Es una referencia visual del render nativo; la validación
definitiva debe hacerse en una Switch real.

## Compilar

### Con Docker

Docker debe estar iniciado:

```bash
./tools/build-with-docker.sh
```

El script utiliza la imagen oficial `devkitpro/devkita64`.

### Con devkitPro instalado

Se necesitan `switch-dev`, `switch-portlibs`, SDL2, SDL2_image y SDL2_ttf:

```bash
make
```

Para comprobar la lógica del juego sin el compilador de Switch:

```bash
make host-test
```

## Copiar a la SD

Después de compilar, copia estos archivos:

```text
/switch/JW-Timeline/JW-Timeline.nro
/switch/JW-Timeline/icon.jpg       (opcional)
```

Los recursos de cartas, fuente y metadatos ya están incluidos dentro del `.nro`.
Las partidas se guardan en:

```text
/switch/JW-Timeline/game.sav
/switch/JW-Timeline/stats.sav
/switch/JW-Timeline/settings.sav
```

## Controles

- Cruceta o cualquiera de los dos sticks: moverse por menús, cartas y
  posiciones. Los sticks tienen zona muerta y repetición progresiva.
- A: elegir o colocar.
- B: cancelar o volver.
- X: ampliar la carta seleccionada.
- En el zoom, ←/→ muestran la carta anterior/siguiente; L/R saltan cinco. A, B o
  X cierra el zoom. La mano no revela el año salvo en modo estudio.
- Y: entrar en el modo de inspección del Timeline. Izquierda/derecha recorre
  sus cartas y A o X amplía la seleccionada.
- ZR: entrar en el modo de inspección del descarte. Izquierda/derecha recorre
  todas las cartas descartadas y A o X amplía la seleccionada.
- L/R: avanzar rápidamente por líneas temporales largas.
- +: pausa durante la partida; salir desde el menú principal.
- Inalámbrico local: ↑/↓ y A para crear/buscar/unirse/comenzar; B cancela o
  vuelve. En partida, la mano propia permanece visible y la del rival es un
  conteo; + permite salir de la sala sin sobrescribir la partida offline.
- Menú principal: `TUTORIAL INTERACTIVO` y `AJUSTES`. En ajustes, usa ←/→ o A
  para cambiar el elemento; el volumen admite silencio. Los ajustes también se
  abren desde la pausa.
- Pantalla táctil: selección directa de botones, cartas y posiciones. Al tocar
  una carta del Timeline o del descarte se amplía directamente. En el zoom,
  toca ‹/› para navegar o fuera de esos controles para cerrar.

Las jugadas muestran un desplazamiento breve de la carta y la respuesta; si la
colocación falla, se ve el descarte y la carta de reemplazo llega boca abajo.
Las cartas nuevas se resaltan cuando la mano de su propietario está visible y
la colocación correcta se resalta en el Timeline. `Reducir animaciones` sustituye
los trayectos por el resultado directo con resaltado.

## Datos compartidos

`tools/generate_card_data.mjs` genera `source/card_data.cpp` directamente desde
`../data/cards.ts`. Si cambian las cartas de la versión web, ejecuta:

```bash
node tools/generate_card_data.mjs
```
