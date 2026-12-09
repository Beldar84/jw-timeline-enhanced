// Expansiones (DLC) en el dispositivo del jugador.
//
// - El catálogo (public/dlc/index.json) se consulta en red al abrir el menú.
// - «Descargar» guarda el manifiesto en localStorage y las imágenes en la caché
//   jw-dlc-<paquete> (Cache Storage), que el Service Worker sirve sin conexión.
// - Las cartas de los paquetes activos se añaden al mazo con deckService.

import { CARD_DATA } from '../data/cards';
import { deckService } from './deckService';
import {
  DLC_CATALOG_URL,
  DlcCatalog,
  DlcCatalogEntry,
  DlcPackManifest,
  dlcCardToGameCard,
  packAssetUrl,
  packManifestUrl,
  validateCatalog,
  validatePackManifest,
} from './dlcFormat';

const STORAGE_KEY = 'jw_timeline_dlc_v1';
const CACHE_PREFIX = 'jw-dlc-';

export interface InstalledPack {
  id: string;
  version: number;
  enabled: boolean;
  installedAt: string;
  /** true si las imágenes están guardadas para jugar sin conexión */
  offline: boolean;
  manifest: DlcPackManifest;
}

type Listener = () => void;

function readStorage(): InstalledPack[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(packs: InstalledPack[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packs));
  } catch (error) {
    console.warn('[DLC] No se pudo guardar la lista de expansiones:', error);
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-cache' });
  const contentType = response.headers.get('content-type') || '';
  // Vercel reescribe las rutas inexistentes a index.html: eso no es un 404 JSON.
  if (!response.ok || !contentType.includes('json')) {
    throw new Error(response.status === 404 || contentType.includes('html') ? 'not-found' : `HTTP ${response.status}`);
  }
  return response.json();
}

class DlcService {
  private installed = new Map<string, InstalledPack>();
  private listeners = new Set<Listener>();
  private catalog: DlcCatalog | null = null;
  private progress = new Map<string, number>();

  constructor() {
    const baseIds = new Map(CARD_DATA.map(card => [card.id, 'el mazo base']));
    for (const pack of readStorage()) {
      const { manifest } = validatePackManifest(pack?.manifest, baseIds);
      if (!manifest || manifest.id !== pack.id) continue;
      this.installed.set(manifest.id, {
        id: manifest.id,
        version: manifest.version,
        enabled: pack.enabled !== false,
        installedAt: typeof pack.installedAt === 'string' ? pack.installedAt : new Date().toISOString(),
        offline: Boolean(pack.offline),
        manifest,
      });
    }
    this.applyToDecks();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach(listener => listener());
  }

  private persistAndApply(): void {
    writeStorage(Array.from(this.installed.values()));
    this.applyToDecks();
    this.notify();
  }

  private applyToDecks(): void {
    const cards = Array.from(this.installed.values())
      .filter(pack => pack.enabled)
      .flatMap(pack => pack.manifest.cards.map(card => dlcCardToGameCard(pack.id, card)));
    deckService.setExpansionCards(cards);
  }

  getInstalled(): InstalledPack[] {
    return Array.from(this.installed.values());
  }

  getInstalledPack(id: string): InstalledPack | undefined {
    return this.installed.get(id);
  }

  getCatalog(): DlcCatalog | null {
    return this.catalog;
  }

  /** Progreso de descarga (0–1) o undefined si no se está descargando. */
  getProgress(id: string): number | undefined {
    return this.progress.get(id);
  }

  getActiveCardCount(): number {
    return deckService.getExpansionCardCount();
  }

  hasUpdate(entry: DlcCatalogEntry): boolean {
    const pack = this.installed.get(entry.id);
    return Boolean(pack && pack.version < entry.version);
  }

  /** Paquetes nuevos o con actualización pendiente (para el aviso del menú). */
  countNews(): number {
    if (!this.catalog) return 0;
    return this.catalog.packs.filter(entry => !this.installed.has(entry.id) || this.hasUpdate(entry)).length;
  }

  async fetchCatalog(): Promise<DlcCatalog> {
    try {
      const { catalog, issues } = validateCatalog(await fetchJson(DLC_CATALOG_URL));
      if (!catalog) throw new Error(issues[0]?.message || 'Catálogo no válido');
      this.catalog = catalog;
    } catch (error) {
      if (error instanceof Error && error.message === 'not-found') {
        this.catalog = { schema: 1, generatedAt: '', packs: [] };
      } else {
        throw error;
      }
    } finally {
      this.notify();
    }
    return this.catalog;
  }

  async fetchManifest(packId: string): Promise<DlcPackManifest> {
    const takenIds = new Map<number, string>(CARD_DATA.map(card => [card.id, 'el mazo base']));
    for (const pack of this.installed.values()) {
      if (pack.id === packId) continue;
      pack.manifest.cards.forEach(card => takenIds.set(card.id, `el paquete «${pack.manifest.name}»`));
    }
    const { manifest, issues } = validatePackManifest(await fetchJson(packManifestUrl(packId)), takenIds);
    if (!manifest) throw new Error(issues.find(issue => issue.level === 'error')?.message || 'Paquete no válido');
    if (manifest.id !== packId) throw new Error('El paquete no coincide con el catálogo.');
    return manifest;
  }

  /** Descarga (o actualiza) un paquete y lo activa. */
  async install(packId: string): Promise<void> {
    if (this.progress.has(packId)) return;
    this.progress.set(packId, 0);
    this.notify();

    try {
      const manifest = await this.fetchManifest(packId);
      const urls = manifest.cards.map(card => packAssetUrl(packId, card.image));
      let offline = false;

      if (typeof caches !== 'undefined') {
        const cache = await caches.open(CACHE_PREFIX + packId);
        let done = 0;
        // Descargas de 4 en 4 para no saturar conexiones móviles
        const queue = [...urls];
        const worker = async () => {
          for (let url = queue.shift(); url; url = queue.shift()) {
            if (!(await cache.match(url))) {
              const response = await fetch(url);
              if (!response.ok) throw new Error(`No se pudo descargar ${url}`);
              await cache.put(url, response);
            }
            done++;
            this.progress.set(packId, done / urls.length);
            this.notify();
          }
        };
        await Promise.all(Array.from({ length: Math.min(4, urls.length) }, worker));

        // Borrar imágenes de versiones anteriores del paquete
        const wanted = new Set(urls.map(url => new URL(url, location.origin).href));
        for (const request of await cache.keys()) {
          if (!wanted.has(request.url)) await cache.delete(request);
        }
        offline = true;
      }

      const previous = this.installed.get(packId);
      this.installed.set(packId, {
        id: packId,
        version: manifest.version,
        enabled: previous ? previous.enabled : true,
        installedAt: new Date().toISOString(),
        offline,
        manifest,
      });
    } finally {
      this.progress.delete(packId);
      this.notify();
    }
    this.persistAndApply();
  }

  setEnabled(packId: string, enabled: boolean): void {
    const pack = this.installed.get(packId);
    if (!pack || pack.enabled === enabled) return;
    this.installed.set(packId, { ...pack, enabled });
    this.persistAndApply();
  }

  async uninstall(packId: string): Promise<void> {
    if (typeof caches !== 'undefined') {
      await caches.delete(CACHE_PREFIX + packId).catch(() => false);
    }
    this.installed.delete(packId);
    this.persistAndApply();
  }
}

export const dlcService = new DlcService();
