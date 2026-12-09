// Compone la imagen de una carta con el mismo diseño que el mazo base:
// ilustración con borde rasgado, cartela con marco dorado y pie «Timeline JW».
// Medidas tomadas de las cartas originales (508 × 768 px). El juego recorta la
// zona de la ilustración (components/Card.tsx), así que la cartela solo se ve
// en la imagen completa.

import type { ArtCrop } from './draft';
import { encodeCanvas } from './encodeCanvas';

export const CARD_WIDTH = 508;
export const CARD_HEIGHT = 768;
/** Súbelo si cambias el diseño: obliga a regenerar las imágenes publicadas. */
export const RENDERER_VERSION = 2;

export const ART_BOX = { x: 36, y: 34, w: 436, h: 578 };
const TITLE_BOX = { x: 40, y: 616, w: 428, h: 100, r: 15 };
const TITLE_FONT = '"Avenir Next", Avenir, "Nunito Sans", "Segoe UI", system-ui, sans-serif';
const FOOTER_FONT = 'Baskerville, "Baskerville Old Face", "Libre Baskerville", Georgia, serif';

export interface RenderOptions {
  id: number;
  name: string;
  art: CanvasImageSource | null;
  artWidth: number;
  artHeight: number;
  crop: ArtCrop;
  placeholder?: string;
}

// Generador pseudoaleatorio con semilla: el borde rasgado de cada carta es
// siempre el mismo aunque se vuelva a publicar.
function seededRandom(seed: number): () => number {
  let state = seed * 2654435761 >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TornOutline {
  top: Array<[number, number]>;
  right: Array<[number, number]>;
  bottom: Array<[number, number]>;
  left: Array<[number, number]>;
}

/** Deterministic, bounded points for the hand-torn illustration edge. */
export function createTornOutline(seed: number): TornOutline {
  const random = seededRandom(seed);
  const { x, y, w, h } = ART_BOX;
  const step = 13;
  const horizontal = (baseY: number, reverse = false) => {
    const points: Array<[number, number]> = [];
    const steps = Math.ceil(w / step);
    for (let index = 0; index <= steps; index++) {
      const offset = w * index / steps;
      const bite = random() < 0.11 ? 3 + random() * 5 : random() * 2.6;
      points.push([
        reverse ? x + w - offset : x + offset,
        Math.max(y, Math.min(y + h, baseY + (reverse ? -bite : bite))),
      ]);
    }
    return points;
  };
  const vertical = (baseX: number, reverse = false) => {
    const points: Array<[number, number]> = [];
    const steps = Math.ceil(h / step);
    for (let index = 0; index <= steps; index++) {
      const offset = h * index / steps;
      const bite = random() < 0.1 ? random() * 8 : random() * 2.5;
      points.push([
        Math.max(x, Math.min(x + w, baseX + (reverse ? bite : -bite))),
        reverse ? y + h - offset : y + offset,
      ]);
    }
    return points;
  };
  return {
    top: horizontal(y),
    right: vertical(x + w),
    bottom: horizontal(y + h, true),
    left: vertical(x, true),
  };
}

function tornPath(ctx: CanvasRenderingContext2D, seed: number): void {
  const { top, right, bottom, left } = createTornOutline(seed);
  const trace = (points: Array<[number, number]>) => {
    for (let index = 1; index < points.length; index++) {
      const [x0, y0] = points[index - 1];
      const [x1, y1] = points[index];
      const midX = (x0 + x1) / 2;
      const midY = (y0 + y1) / 2;
      ctx.quadraticCurveTo(x0, y0, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last[0], last[1]);
  };
  ctx.beginPath();
  ctx.moveTo(top[0][0], top[0][1]);
  trace(top);
  trace(right);
  trace(bottom);
  trace(left);
  ctx.closePath();
}

/** Rectángulo de dibujo de la ilustración según el encuadre ("cover" + zoom + desplazamiento). */
export function artPlacement(artWidth: number, artHeight: number, crop: ArtCrop) {
  const cover = Math.max(ART_BOX.w / artWidth, ART_BOX.h / artHeight);
  const scale = cover * Math.max(1, crop.zoom);
  const drawW = artWidth * scale;
  const drawH = artHeight * scale;
  const overflowX = drawW - ART_BOX.w;
  const overflowY = drawH - ART_BOX.h;
  return {
    x: ART_BOX.x - (overflowX / 2) * (1 + clamp(crop.offsetX, -1, 1)),
    y: ART_BOX.y - (overflowY / 2) * (1 + clamp(crop.offsetY, -1, 1)),
    w: drawW,
    h: drawH,
    overflowX,
    overflowY,
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, beginPath = true): void {
  if (beginPath) ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTitle(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] | null {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (!current || ctx.measureText(word).width > maxWidth) return null;
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length <= maxLines ? lines : null;
}

function drawTitle(ctx: CanvasRenderingContext2D, title: string): void {
  const { x, y, w, h } = TITLE_BOX;
  const maxWidth = w - 34;
  // Del tamaño de las cartas originales (≈32 px) hacia abajo hasta que quepa
  for (let size = 32; size >= 17; size -= 1) {
    ctx.font = `400 ${size}px ${TITLE_FONT}`;
    const lines = wrapTitle(ctx, title, maxWidth, size >= 24 ? 2 : 3);
    if (!lines) continue;
    const lineHeight = size * 1.16;
    const top = y + h / 2 - (lines.length * lineHeight) / 2 + lineHeight / 2;
    ctx.fillStyle = '#1e1e1e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, index) => ctx.fillText(line, x + w / 2, top + index * lineHeight + 1));
    return;
  }
  ctx.font = `400 16px ${TITLE_FONT}`;
  ctx.fillStyle = '#1e1e1e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 60), x + w / 2, y + h / 2, maxWidth);
}

function drawPaperFrame(ctx: CanvasRenderingContext2D): void {
  const { x, y, w, h, r } = TITLE_BOX;
  const gold = ctx.createLinearGradient(x, y, x + w, y + h);
  gold.addColorStop(0, '#c99d44');
  gold.addColorStop(0.18, '#f2d477');
  gold.addColorStop(0.42, '#c49132');
  gold.addColorStop(0.68, '#f7df91');
  gold.addColorStop(1, '#b57f2c');

  ctx.save();
  ctx.shadowColor = 'rgba(60,40,10,.28)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  roundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();

  roundedRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 9;
  ctx.stroke();

  // Subtle, deterministic flecks reproduce the pressed paper grain without
  // adding assets or making the same card vary between previews and exports.
  ctx.save();
  roundedRect(ctx, x + 1, y + 1, w - 2, h - 2, r - 1);
  roundedRect(ctx, x + 8, y + 8, w - 16, h - 16, r - 6, false);
  ctx.clip('evenodd');
  const random = seededRandom(0x4a57);
  for (let i = 0; i < 220; i++) {
    const px = x + random() * w;
    const py = y + random() * h;
    ctx.fillStyle = random() > 0.5 ? 'rgba(255,244,195,.45)' : 'rgba(104,70,20,.22)';
    ctx.fillRect(px, py, 1 + random() * 2.5, 0.7 + random() * 1.2);
  }
  ctx.restore();

  roundedRect(ctx, x + 5, y + 5, w - 10, h - 10, r - 4);
  ctx.strokeStyle = 'rgba(150,108,36,.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, label: string): void {
  const { x, y, w, h } = ART_BOX;
  const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
  gradient.addColorStop(0, '#efe3c8');
  gradient.addColorStop(1, '#d9c69c');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
  ctx.fillStyle = 'rgba(92,74,40,.55)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 22px Cinzel, Georgia, serif`;
  ctx.fillText(label, x + w / 2, y + h / 2);
}

export function renderCard(ctx: CanvasRenderingContext2D, options: RenderOptions): void {
  ctx.save();
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Ilustración con borde rasgado
  ctx.save();
  tornPath(ctx, options.id);
  ctx.clip();
  if (options.art && options.artWidth > 0 && options.artHeight > 0) {
    const place = artPlacement(options.artWidth, options.artHeight, options.crop);
    ctx.drawImage(options.art, place.x, place.y, place.w, place.h);
  } else {
    drawPlaceholder(ctx, options.placeholder || 'Sin ilustración');
  }
  ctx.restore();

  // Filo del papel
  tornPath(ctx, options.id);
  ctx.strokeStyle = 'rgba(80,60,30,.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Cartela con marco dorado y grano sutil, como en las cartas originales.
  drawPaperFrame(ctx);
  drawTitle(ctx, options.name || 'Sin título');

  // Pie
  ctx.font = `15px ${FOOTER_FONT}`;
  ctx.fillStyle = '#3b63c4';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Timeline JW', CARD_WIDTH - 40, CARD_HEIGHT - 20);
  ctx.restore();
}

/** Exporta la carta: WebP si el navegador sabe codificarlo, JPEG si no (Safari). */
export async function exportCard(options: RenderOptions): Promise<{ blob: Blob; extension: 'webp' | 'jpg' }> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no permite dibujar en canvas.');
  renderCard(ctx, options);
  return encodeCanvas(canvas);
}

export async function sha256Prefix(blob: Blob, length = 8): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('').slice(0, length);
}
