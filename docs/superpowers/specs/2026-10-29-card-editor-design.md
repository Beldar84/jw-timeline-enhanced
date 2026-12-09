# Editor local de cartas

Diseño aprobado en la conversación el 29 de octubre de 2026.

Completar el Estudio React/Vite existente para crear cartas en este Mac, con nombre, año, referencia, ilustración, encuadre interactivo y borradores persistentes. Conservar los cambios previos del repositorio.

## Enfoque

Se reutiliza `studio/`: ya contiene el flujo de edición y preparación de expansiones. Una aplicación separada duplicaría ese trabajo; un editor alojado necesitaría persistencia y control de acceso adicionales. El usuario aprobó completar la herramienta local.

## Resultado

- Composición de 508 × 768 px con ilustración de borde rasgado, cartela dorada, título y pie «Timeline JW», comparada con las imágenes originales del mazo.
- Vista de la carta en partida con el recorte y los datos que usa el juego.
- Descarga individual de la composición sin preparar ni publicar un paquete, con estados de carga y error.
- Mantener carga de imágenes, encuadre y guardado actuales.
- Sin nuevas dependencias, publicación remota ni cambios en autenticación o reglas del juego.

La composición recrea el diseño; no se promete identidad píxel a píxel con ilustraciones o bordes artesanales distintos. Se conserva Avenir Next del Mac para la cartela.
