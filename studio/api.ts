import { STUDIO_API, STUDIO_HEADER } from './draft';
import type { PublishResponse, StudioDraft, StudioPackSummary } from './draft';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${STUDIO_API}${path}`, {
    ...init,
    headers: { [STUDIO_HEADER]: '1', ...(init.headers || {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `Error ${response.status}`);
  }
  return response.json() as Promise<T>;
}

const json = (value: unknown): RequestInit => ({
  body: JSON.stringify(value),
  headers: { 'Content-Type': 'application/json' },
});

export const studioApi = {
  listPacks: () => request<StudioPackSummary[]>('/packs'),
  getPack: (id: string) => request<StudioDraft>(`/packs/${encodeURIComponent(id)}`),
  savePack: (draft: StudioDraft) =>
    request<{ ok: true }>(`/packs/${encodeURIComponent(draft.pack.id)}`, { method: 'PUT', ...json(draft) }),
  uploadArt: (packId: string, fileName: string, blob: Blob) =>
    request<{ file: string }>(`/packs/${encodeURIComponent(packId)}/art/${encodeURIComponent(fileName)}`, { method: 'PUT', body: blob }),
  uploadCardImage: (packId: string, fileName: string, blob: Blob) =>
    request<{ image: string }>(`/packs/${encodeURIComponent(packId)}/cards/${encodeURIComponent(fileName)}`, { method: 'PUT', body: blob }),
  publish: (packId: string, manifest: unknown, coverCardId?: number) =>
    request<PublishResponse>(`/packs/${encodeURIComponent(packId)}/publish`, { method: 'POST', ...json({ manifest, coverCardId }) }),
  unpublish: (packId: string) =>
    request<{ ok: true }>(`/packs/${encodeURIComponent(packId)}/unpublish`, { method: 'POST' }),
  async loadArt(packId: string, file: string): Promise<ImageBitmap> {
    const response = await fetch(`${STUDIO_API}/packs/${encodeURIComponent(packId)}/${file}`, {
      headers: { [STUDIO_HEADER]: '1' },
    });
    if (!response.ok) throw new Error('No se pudo cargar la ilustración.');
    return createImageBitmap(await response.blob());
  },
};

// Caché de ilustraciones ya decodificadas (clave: paquete/archivo/subida)
const artCache = new Map<string, Promise<ImageBitmap>>();

export function getArtBitmap(packId: string, file: string, uploadedAt: string): Promise<ImageBitmap> {
  const key = `${packId}/${file}/${uploadedAt}`;
  let promise = artCache.get(key);
  if (!promise) {
    promise = studioApi.loadArt(packId, file);
    promise.catch(() => artCache.delete(key));
    artCache.set(key, promise);
  }
  return promise;
}

/** Reduce la ilustración subida (máx. 1600 px) para no llenar el repositorio. */
export async function prepareArt(file: Blob): Promise<{ blob: Blob; width: number; height: number; extension: 'jpg' | 'webp' }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no permite procesar imágenes.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const encode = (type: string) => new Promise<Blob | null>(done => canvas.toBlob(done, type, 0.9));
  const webp = await encode('image/webp');
  if (webp && webp.type === 'image/webp') return { blob: webp, width, height, extension: 'webp' };
  const jpeg = await encode('image/jpeg');
  if (!jpeg) throw new Error('No se pudo procesar la imagen.');
  return { blob: jpeg, width, height, extension: 'jpg' };
}
