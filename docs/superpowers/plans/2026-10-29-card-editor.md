# Editor local de cartas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Completar el editor local con composición fiel al mazo y descarga individual.

**Architecture:** Reutilizar `studio/`, su renderer canvas y su persistencia. La descarga emplea el mismo renderer que la publicación para que vista previa y archivo coincidan.

**Tech Stack:** React 19, TypeScript, Canvas, Vite y Vitest existentes.

**Spec:** `docs/superpowers/specs/2026-10-29-card-editor-design.md`

## Global Constraints

- Un trabajador Luna Medium a la vez, según las instrucciones del usuario.
- Conservar cambios previos; no commits ni publicación remota.
- Sin dependencias nuevas ni cambios de permisos.
- Formato 508 × 768 y tipografía Avenir Next en este Mac.

## Review Focus

- Imagen pendiente o fallida: impedir descargar una ilustración anterior o un marcador.
- Cambio de carta o imagen: actualizar inmediatamente la vista y disponibilidad de descarga.
- Error de codificación: informar y permitir reintentar.
- Nombres largos: mantener el título dentro de la cartela y un archivo con nombre válido.
- Descarga: respetar encuadre y formato real del archivo; conservar los borradores.

### Task 1: Composición y descarga individual

**Files:** `studio/cardRenderer.ts`, `studio/CardPreview.tsx`, `studio/studio.css`; helper/test de descarga si aporta cobertura; `docs/DLC.md`.

**Interfaces:** Consumir `RenderOptions`, `exportCard(options)` y `StudioCard`; conservar sus contratos y el flujo de publicación.

- [x] Registrar copia inicial de los archivos afectados para distinguir este incremento de los archivos sin rastrear previos.
- [x] Añadir pruebas significativas para fallback de codificación, errores de exportación y encuadre; ejecutar antes del cambio pertinente.
- [x] Ajustar el renderer frente a originales: contorno orgánico, marco dorado con textura discreta, proporciones y título legible.
- [x] Añadir descarga individual con imagen cargada, estados accesibles y gestión de errores. Evitar imagen anterior al cambiar de carta.
- [x] Documentar uso y formatos de descarga en `docs/DLC.md`.
- [x] Ejecutar `npm test`, `npm run typecheck`, `npm run build` y build del estudio con salida temporal. Lint no aplica si no existe configuración.
- [x] Verificar en navegador crear carta, ilustración, edición, encuadre, descarga y persistencia tras recargar; comparar diseño con originales.
- [x] Revisar diff propio, actualizar Graphify y su extracción semántica de los documentos modificados, exportar HTML.

El usuario ya aprobó ejecutar este alcance; se continúa sin otra ronda de confirmación.
