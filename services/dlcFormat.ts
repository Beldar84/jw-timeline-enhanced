// Formato de los paquetes de expansión (DLC) de JW Timeline.
//
// Estructura publicada (se sirve tal cual desde Vercel):
//   public/dlc/index.json              Catálogo con todos los paquetes
//   public/dlc/<pack>/pack.json        Manifiesto del paquete
//   public/dlc/<pack>/cards/<id>-<hash>.webp   Imágenes de carta (nombre con hash
//                                              para poder cachearlas como inmutables)
//
// El Estudio (npm run studio) genera estos archivos; la app y los tests los
// validan con las mismas funciones de este módulo.

import type { Card } from '../types';

export const DLC_SCHEMA_VERSION = 1;
export const DLC_BASE_PATH = '/dlc';
export const DLC_CATALOG_URL = `${DLC_BASE_PATH}/index.json`;

// IDs 1–112 son el mazo base. Las expansiones empiezan en 113 (la investigación
// de fechas adicionales ya numera así sus filas).
export const FIRST_DLC_CARD_ID = 113;
export const MAX_DLC_CARD_ID = 999_999;
export const MAX_CARD_NAME_LENGTH = 70;
export const MAX_BIBLE_REF_LENGTH = 60;
export const MAX_PACK_NAME_LENGTH = 40;
export const MAX_PACK_DESCRIPTION_LENGTH = 200;
export const MAX_CARDS_PER_PACK = 500;
// Años plausibles: la carta de la Creación usa -14.000 millones.
export const MIN_CARD_YEAR = -20_000_000_000;
export const MAX_CARD_YEAR = 2_100;

export const PACK_ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
export const CARD_IMAGE_PATTERN = /^cards\/(\d+)-([0-9a-f]{8})\.(webp|jpg)$/;

export const DLC_PACK_COLORS = ['gold', 'crimson', 'olive', 'azure', 'violet', 'teal'] as const;
export type DlcPackColor = typeof DLC_PACK_COLORS[number];

export interface DlcCardEntry {
  id: number;
  name: string;
  year: number;
  bibleRef?: string;
  /** Ruta relativa a la carpeta del paquete, p. ej. "cards/113-1a2b3c4d.webp" */
  image: string;
}

export interface DlcPackManifest {
  schema: number;
  id: string;
  name: string;
  description: string;
  icon: string;
  color: DlcPackColor;
  version: number;
  updatedAt: string;
  cards: DlcCardEntry[];
}

export interface DlcCatalogEntry {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: DlcPackColor;
  version: number;
  updatedAt: string;
  cardCount: number;
  sizeBytes: number;
  yearRange: [number, number];
  /** Imagen de portada, relativa a la carpeta del paquete */
  cover: string;
}

export interface DlcCatalog {
  schema: number;
  generatedAt: string;
  packs: DlcCatalogEntry[];
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  message: string;
  cardId?: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isShortText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

export function packAssetUrl(packId: string, relativePath: string): string {
  return `${DLC_BASE_PATH}/${packId}/${relativePath}`;
}

export function packManifestUrl(packId: string): string {
  return packAssetUrl(packId, 'pack.json');
}

export function dlcCardToGameCard(packId: string, card: DlcCardEntry): Card {
  return {
    id: card.id,
    name: card.name,
    year: card.year,
    imageUrl: packAssetUrl(packId, card.image),
    ...(card.bibleRef ? { bibleRef: card.bibleRef } : {}),
  };
}

/** "-1943" → "1.943 a.e.c."; "33" → "33 e.c." (mismo formato que components/Card.tsx) */
export function formatCardYear(year: number): string {
  if (Math.abs(year) >= 1_000_000) {
    const millions = Math.round(Math.abs(year) / 1_000_000).toLocaleString('de-DE');
    return `${millions} M ${year < 0 ? 'a.e.c.' : 'e.c.'}`;
  }
  const absolute = Math.abs(year).toLocaleString('de-DE');
  return year < 0 ? `${absolute} a.e.c.` : `${absolute} e.c.`;
}

/**
 * Valida un manifiesto de paquete. `takenIds` son los IDs que ya existen fuera
 * del paquete (mazo base y otros paquetes) para detectar colisiones.
 */
export function validatePackManifest(
  value: unknown,
  takenIds: ReadonlyMap<number, string> = new Map(),
): { manifest: DlcPackManifest | null; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const error = (message: string, cardId?: number) => issues.push({ level: 'error', message, cardId });
  const warning = (message: string, cardId?: number) => issues.push({ level: 'warning', message, cardId });

  if (!isRecord(value)) {
    error('El manifiesto no es un objeto JSON.');
    return { manifest: null, issues };
  }

  if (value.schema !== DLC_SCHEMA_VERSION) error(`Versión de formato no soportada: ${String(value.schema)}.`);
  if (typeof value.id !== 'string' || !PACK_ID_PATTERN.test(value.id)) {
    error('El identificador del paquete debe usar minúsculas, números y guiones (máx. 40).');
  }
  if (!isShortText(value.name, MAX_PACK_NAME_LENGTH)) error(`El nombre del paquete es obligatorio (máx. ${MAX_PACK_NAME_LENGTH}).`);
  if (typeof value.description !== 'string' || value.description.length > MAX_PACK_DESCRIPTION_LENGTH) {
    error(`La descripción no puede superar ${MAX_PACK_DESCRIPTION_LENGTH} caracteres.`);
  }
  if (!isShortText(value.icon, 8)) error('El icono debe ser un emoji o texto muy corto.');
  if (typeof value.color !== 'string' || !(DLC_PACK_COLORS as readonly string[]).includes(value.color)) {
    error('Color de paquete no válido.');
  }
  if (!Number.isInteger(value.version) || (value.version as number) < 1) error('La versión debe ser un entero ≥ 1.');
  if (typeof value.updatedAt !== 'string' || Number.isNaN(Date.parse(value.updatedAt))) error('Fecha de actualización no válida.');

  if (!Array.isArray(value.cards) || value.cards.length === 0) {
    error('El paquete no tiene cartas.');
  } else if (value.cards.length > MAX_CARDS_PER_PACK) {
    error(`Un paquete admite como máximo ${MAX_CARDS_PER_PACK} cartas.`);
  }

  const seen = new Set<number>();
  const cards: DlcCardEntry[] = [];
  for (const raw of Array.isArray(value.cards) ? value.cards : []) {
    if (!isRecord(raw)) {
      error('Hay una carta con formato incorrecto.');
      continue;
    }
    const id = raw.id;
    if (!Number.isInteger(id) || (id as number) < FIRST_DLC_CARD_ID || (id as number) > MAX_DLC_CARD_ID) {
      error(`ID de carta no válido: ${String(id)} (debe ser un entero ≥ ${FIRST_DLC_CARD_ID}).`);
      continue;
    }
    const cardId = id as number;
    if (seen.has(cardId)) error(`El ID ${cardId} está repetido en el paquete.`, cardId);
    seen.add(cardId);
    const owner = takenIds.get(cardId);
    if (owner) error(`El ID ${cardId} ya lo usa ${owner}.`, cardId);

    if (!isShortText(raw.name, MAX_CARD_NAME_LENGTH)) error(`Carta ${cardId}: nombre vacío o demasiado largo.`, cardId);
    if (!Number.isInteger(raw.year) || (raw.year as number) < MIN_CARD_YEAR || (raw.year as number) > MAX_CARD_YEAR) {
      error(`Carta ${cardId}: el año debe ser un entero (negativo para a.e.c.).`, cardId);
    }
    if (raw.bibleRef !== undefined && !isShortText(raw.bibleRef, MAX_BIBLE_REF_LENGTH)) {
      error(`Carta ${cardId}: referencia bíblica demasiado larga.`, cardId);
    }
    const imageMatch = typeof raw.image === 'string' ? CARD_IMAGE_PATTERN.exec(raw.image) : null;
    if (!imageMatch) {
      error(`Carta ${cardId}: ruta de imagen no válida.`, cardId);
    } else if (Number(imageMatch[1]) !== cardId) {
      warning(`Carta ${cardId}: la imagen tiene el número de otra carta.`, cardId);
    }

    cards.push({
      id: cardId,
      name: String(raw.name ?? ''),
      year: Number(raw.year),
      image: String(raw.image ?? ''),
      ...(typeof raw.bibleRef === 'string' && raw.bibleRef ? { bibleRef: raw.bibleRef } : {}),
    });
  }

  if (issues.some(issue => issue.level === 'error')) return { manifest: null, issues };

  return {
    manifest: {
      schema: DLC_SCHEMA_VERSION,
      id: value.id as string,
      name: (value.name as string).trim(),
      description: (value.description as string).trim(),
      icon: value.icon as string,
      color: value.color as DlcPackColor,
      version: value.version as number,
      updatedAt: value.updatedAt as string,
      cards,
    },
    issues,
  };
}

export function validateCatalog(value: unknown): { catalog: DlcCatalog | null; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  if (!isRecord(value) || value.schema !== DLC_SCHEMA_VERSION || !Array.isArray(value.packs)) {
    issues.push({ level: 'error', message: 'Catálogo de expansiones con formato incorrecto.' });
    return { catalog: null, issues };
  }
  const packs: DlcCatalogEntry[] = [];
  const ids = new Set<string>();
  for (const raw of value.packs) {
    if (
      !isRecord(raw)
      || typeof raw.id !== 'string' || !PACK_ID_PATTERN.test(raw.id)
      || !isShortText(raw.name, MAX_PACK_NAME_LENGTH)
      || !Number.isInteger(raw.version)
      || !Number.isInteger(raw.cardCount)
      || typeof raw.cover !== 'string' || !CARD_IMAGE_PATTERN.test(raw.cover)
    ) {
      issues.push({ level: 'error', message: `Entrada de catálogo no válida: ${isRecord(raw) ? String(raw.id) : '?'}` });
      continue;
    }
    if (ids.has(raw.id)) {
      issues.push({ level: 'error', message: `Paquete repetido en el catálogo: ${raw.id}` });
      continue;
    }
    ids.add(raw.id);
    const yearRange = Array.isArray(raw.yearRange) && raw.yearRange.length === 2
      ? [Number(raw.yearRange[0]), Number(raw.yearRange[1])] as [number, number]
      : [0, 0] as [number, number];
    packs.push({
      id: raw.id,
      name: raw.name,
      description: typeof raw.description === 'string' ? raw.description : '',
      icon: typeof raw.icon === 'string' ? raw.icon : '✦',
      color: (DLC_PACK_COLORS as readonly string[]).includes(String(raw.color)) ? raw.color as DlcPackColor : 'gold',
      version: raw.version as number,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
      cardCount: raw.cardCount as number,
      sizeBytes: Number.isFinite(raw.sizeBytes) ? Number(raw.sizeBytes) : 0,
      yearRange,
      cover: raw.cover,
    });
  }
  return { catalog: { schema: DLC_SCHEMA_VERSION, generatedAt: String(value.generatedAt ?? ''), packs }, issues };
}

/** Construye la entrada de catálogo a partir de un manifiesto ya validado. */
export function buildCatalogEntry(manifest: DlcPackManifest, sizeBytes: number, coverCardId?: number): DlcCatalogEntry {
  const years = manifest.cards.map(card => card.year);
  const cover = manifest.cards.find(card => card.id === coverCardId) ?? manifest.cards[0];
  return {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    icon: manifest.icon,
    color: manifest.color,
    version: manifest.version,
    updatedAt: manifest.updatedAt,
    cardCount: manifest.cards.length,
    sizeBytes,
    yearRange: [Math.min(...years), Math.max(...years)],
    cover: cover.image,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`;
}
