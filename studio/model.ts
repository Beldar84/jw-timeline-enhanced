import { CARD_DATA } from '../data/cards';
import {
  FIRST_DLC_CARD_ID,
  MAX_BIBLE_REF_LENGTH,
  MAX_CARD_NAME_LENGTH,
  MAX_CARD_YEAR,
  MAX_DLC_CARD_ID,
  MIN_CARD_YEAR,
} from '../services/dlcFormat';
import type { Card } from '../types';
import type { StudioCard, StudioDraft, StudioPackSummary } from './draft';
import { RENDERER_VERSION } from './cardRenderer';

export type CardState = 'error' | 'draft' | 'ready' | 'changed' | 'published';

export interface CardCheck {
  state: CardState;
  errors: string[];
  warnings: string[];
}

export const STATE_LABELS: Record<CardState, string> = {
  error: 'Revisar',
  draft: 'Sin ilustración',
  ready: 'Lista',
  changed: 'Cambios sin publicar',
  published: 'Publicada',
};

const normalizeName = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

const BASE_BY_ID = new Map(CARD_DATA.map(card => [card.id, card]));
const BASE_NAMES = new Map(CARD_DATA.map(card => [normalizeName(card.name), card]));

export function renderKey(card: StudioCard): string {
  return JSON.stringify([RENDERER_VERSION, card.id, card.name.trim(), card.art?.file, card.art?.uploadedAt, card.art?.crop]);
}

export function dataSignature(card: StudioCard): string {
  return JSON.stringify([renderKey(card), card.year, card.bibleRef.trim()]);
}

/** IDs en uso fuera del paquete actual (mazo base + otros paquetes) */
export function takenIdsOutside(packId: string, summaries: StudioPackSummary[]): Map<number, string> {
  const taken = new Map<number, string>(CARD_DATA.map(card => [card.id, 'el mazo base']));
  for (const summary of summaries) {
    if (summary.id === packId) continue;
    summary.cardIds.forEach(id => taken.set(id, `el paquete «${summary.name}»`));
  }
  return taken;
}

export function nextFreeId(draft: StudioDraft, summaries: StudioPackSummary[]): number {
  let max = FIRST_DLC_CARD_ID - 1;
  for (const id of takenIdsOutside(draft.pack.id, summaries).keys()) max = Math.max(max, id);
  for (const card of draft.cards) max = Math.max(max, card.id);
  return max + 1;
}

export function checkCard(card: StudioCard, draft: StudioDraft, taken: Map<number, string>): CardCheck {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Number.isInteger(card.id) || card.id < FIRST_DLC_CARD_ID || card.id > MAX_DLC_CARD_ID) {
    errors.push(`El ID debe ser un entero a partir de ${FIRST_DLC_CARD_ID}.`);
  } else if (taken.has(card.id)) {
    errors.push(`El ID ${card.id} ya lo usa ${taken.get(card.id)}.`);
  } else if (draft.cards.filter(other => other.id === card.id).length > 1) {
    errors.push(`El ID ${card.id} está repetido en este paquete.`);
  }

  const name = card.name.trim();
  if (!name) errors.push('Falta el nombre.');
  else if (name.length > MAX_CARD_NAME_LENGTH) errors.push(`El nombre supera ${MAX_CARD_NAME_LENGTH} caracteres.`);

  if (card.year === null || !Number.isInteger(card.year)) errors.push('Falta el año.');
  else if (card.year < MIN_CARD_YEAR || card.year > MAX_CARD_YEAR) errors.push('Año fuera de rango.');

  if (card.bibleRef.length > MAX_BIBLE_REF_LENGTH) errors.push(`La referencia supera ${MAX_BIBLE_REF_LENGTH} caracteres.`);

  if (name) {
    const key = normalizeName(name);
    const base = BASE_NAMES.get(key);
    if (base) warnings.push(`Ya existe una carta base con este nombre (ID ${base.id}).`);
    else if (draft.cards.some(other => other.id !== card.id && normalizeName(other.name) === key)) {
      warnings.push('Hay otra carta con el mismo nombre en el paquete.');
    }
  }

  let state: CardState;
  if (errors.length) state = 'error';
  else if (!card.art) state = 'draft';
  else if (!card.publishedImage) state = 'ready';
  else if (card.publishedSignature !== dataSignature(card)) state = 'changed';
  else state = 'published';

  return { state, errors, warnings };
}

export interface TimelineContext {
  previous: Card | null;
  next: Card | null;
  sameYear: Card[];
}

/** Dónde caería la carta en la línea temporal (mazo base + este paquete). */
export function timelineContext(card: StudioCard, draft: StudioDraft): TimelineContext | null {
  if (card.year === null) return null;
  const year = card.year;
  const pool: Card[] = [
    ...CARD_DATA,
    ...draft.cards
      .filter(other => other.id !== card.id && other.year !== null && other.name.trim())
      .map(other => ({ id: other.id, name: other.name, year: other.year as number, imageUrl: '' })),
  ];
  let previous: Card | null = null;
  let next: Card | null = null;
  const sameYear: Card[] = [];
  for (const other of pool) {
    if (other.year === year) sameYear.push(other);
    else if (other.year < year && (!previous || other.year > previous.year)) previous = other;
    else if (other.year > year && (!next || other.year < next.year)) next = other;
  }
  return { previous, next, sameYear };
}

export function isBaseCard(id: number): boolean {
  return BASE_BY_ID.has(id);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}
