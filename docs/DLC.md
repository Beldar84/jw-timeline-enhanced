# Expansiones (DLC): guía del Estudio

Las expansiones son paquetes de cartas nuevas que los jugadores descargan desde
**Menú → Expansiones**. Se crean con el Estudio, una herramienta local que solo
funciona en tu ordenador y escribe directamente en el repositorio.

## 1. Abrir el Estudio

```bash
npm install        # la primera vez
npm run studio
```

Se abre `http://127.0.0.1:5180`. El servidor solo escucha en tu ordenador y solo
acepta peticiones de la propia página del estudio.

## 2. Crear un paquete

**+ Nuevo paquete** → nombre, identificador (se propone solo a partir del nombre),
descripción, icono y color. El identificador es la carpeta del paquete y la clave
con la que los jugadores lo guardan: **no se puede cambiar después**.

## 3. Añadir cartas

- **Importar Excel/CSV**: elige el archivo (por ejemplo
  `outputs/jw-timeline-investigacion/cartas-jw-timeline-ampliado.xlsx`), la hoja
  (se preselecciona «Fechas adicionales»), revisa qué columna es cada dato y, si
  quieres, limita el rango de IDs (p. ej. 113–130 para las genealogías). Las
  filas se importan como **borradores**.
- **+ Añadir carta**: crea una carta vacía con el siguiente ID libre.

Cada carta tiene nombre (máx. 70 caracteres), año (con a.e.c./e.c.), referencia
bíblica opcional y una nota interna que no se publica (fuente, enlace…).

## 4. Ilustrar

Arrastra una imagen al recuadro, pégala con ⌘V o pulsa **Elegir archivo**. El
estudio la reduce a 1600 px como máximo, la guarda en
`dlc-src/<paquete>/art/` y compone la carta con el marco del juego: borde
rasgado, cartela dorada con el título y el pie «Timeline JW».

- **Encuadre**: arrastra sobre la vista previa; rueda del ratón, deslizador o
  teclas `+`/`−` para el zoom; flechas para mover. **Centrar** lo restablece.
- **Así se ve en la partida**: el juego recorta la zona de la ilustración y
  escribe el nombre, la referencia y el año debajo. Comprueba que lo importante
  queda dentro.
- Para que el título se vea igual que en las cartas originales, usa el estudio
  en el Mac: la cartela usa la fuente Avenir Next del sistema.
- Pulsa **Descargar carta** bajo la imagen para guardar esa composición, incluso
  antes de publicar el paquete. Se descarga como WebP o, si el navegador no lo
  codifica, como JPEG; el archivo incluye el ID y un nombre limpio.

Solo uses ilustraciones que tengas derecho a distribuir.

## 5. Revisar

La lista muestra el estado de cada carta:

| Punto | Estado |
|---|---|
| ○ hueco | Borrador sin ilustración (no se publica) |
| ● ámbar | Lista o con cambios sin publicar |
| ● verde | Publicada |
| ● rojo | Hay que revisarla (ID repetido, falta el año…) |

El editor avisa además de nombres repetidos y de cartas del mismo año (en la
partida valen los dos órdenes) y enseña entre qué cartas caería en la línea
temporal.

## 6. Publicar

**Publicar** compone las imágenes que han cambiado (WebP, o JPEG si el navegador
no codifica WebP), las guarda en `public/dlc/<paquete>/cards/` con un hash en el
nombre, escribe `pack.json`, borra imágenes antiguas y regenera
`public/dlc/index.json`. Cada publicación sube la versión del paquete.

Después, súbelo:

```bash
git add public/dlc dlc-src
git commit -m "DLC: <nombre> vN"
git push
```

Vercel despliega y los jugadores ven el aviso **NUEVO** (o **NUEVA VERSIÓN**) en
el menú.

## Reglas importantes

- **IDs únicos para siempre.** Las expansiones usan IDs desde el 113 (1–112 es el
  mazo base). No reutilices el ID de una carta publicada para otra distinta: las
  partidas guardadas y las estadísticas se refieren a las cartas por su ID. El
  estudio impide duplicados entre paquetes.
- **`dlc-src/` también se versiona**: contiene los borradores y las ilustraciones
  originales para poder regenerar las cartas más adelante.
- **Retirar un paquete** (lápiz ✎ junto al nombre → Retirar paquete) borra
  `public/dlc/<paquete>/`. Quien ya lo tenga descargado lo conserva hasta que lo
  elimine.
- CI valida en cada push que `public/dlc` es coherente (`services/dlcPacks.test.ts`).

## Cómo lo usa el jugador

- **Descargar** guarda las imágenes en el dispositivo (Cache Storage) y el
  paquete funciona sin conexión.
- **Incluir en el mazo** activa o desactiva el paquete sin borrarlo. Las cartas
  activas se mezclan con el mazo base en las partidas locales, contra la IA, en el
  modo estudio y en las partidas en tiempo real que crea ese jugador (los demás
  ven las imágenes aunque no tengan el paquete).
- Las partidas **por turnos** (Cloud Functions) y el **port de Switch** usan solo
  el mazo base.

## Formato (referencia)

```text
public/dlc/index.json                     catálogo (lo genera el estudio)
public/dlc/<paquete>/pack.json            manifiesto
public/dlc/<paquete>/cards/<id>-<hash>.webp
dlc-src/<paquete>/draft.json              borrador del estudio
dlc-src/<paquete>/art/<id>.webp|jpg       ilustración original
```

Los tipos y la validación están en `services/dlcFormat.ts`; la parte del juego,
en `services/dlcService.ts` y `components/DlcPanel.tsx`; el estudio, en `studio/`.
