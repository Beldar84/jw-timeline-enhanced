// Formato de trabajo del Estudio (dlc-src/<paquete>/draft.json). No se publica:
// guarda los borradores, las ilustraciones originales y el encuadre de cada
// carta para poder volver a generar las imágenes cuando se edite algo.

import type { DlcPackColor } from '../services/dlcFormat';

export const STUDIO_API = '/__studio/api';
export const STUDIO_HEADER = 'x-jw-studio';

export interface ArtCrop {
  /** 1 = la ilustración cubre justo la ventana; hasta 3 = ampliada */
  zoom: number;
  /** -1…1: desplazamiento dentro del margen sobrante (0 = centrada) */
  offsetX: number;
  offsetY: number;
}

export interface StudioArt {
  /** Ruta relativa a dlc-src/<paquete>/, p. ej. "art/113.jpg" */
  file: string;
  width: number;
  height: number;
  /** Marca de subida: cambia al sustituir la ilustración */
  uploadedAt: string;
  crop: ArtCrop;
}

export interface StudioCard {
  id: number;
  name: string;
  year: number | null;
  bibleRef: string;
  /** Nota interna (fuente, enlace…). No se publica. */
  source?: string;
  art?: StudioArt;
  /** Imagen publicada (relativa a public/dlc/<paquete>/) */
  publishedImage?: string;
  /** Huella de lo que se dibuja (título, ilustración, encuadre) en la imagen publicada */
  publishedRenderKey?: string;
  /** Huella de todos los datos publicados (incluye año y referencia) */
  publishedSignature?: string;
}

export interface StudioPackMeta {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: DlcPackColor;
  coverCardId?: number;
}

export interface StudioDraft {
  schema: 1;
  pack: StudioPackMeta;
  cards: StudioCard[];
  publishedVersion: number;
  publishedAt?: string;
}

export interface StudioPackSummary {
  id: string;
  name: string;
  icon: string;
  cardIds: number[];
  publishedVersion: number;
}

export interface PublishRequest {
  manifest: unknown;
  coverCardId?: number;
}

export interface PublishResponse {
  version: number;
  sizeBytes: number;
  removedFiles: number;
}
