// API local del Estudio de expansiones. Solo existe dentro del servidor de
// desarrollo de Vite (npm run studio), escucha en 127.0.0.1 y escribe en:
//   dlc-src/<paquete>/   borradores e ilustraciones originales (se versionan)
//   public/dlc/          paquetes publicados que sirve la web

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { CARD_DATA } from '../data/cards';
import {
  CARD_IMAGE_PATTERN,
  DLC_SCHEMA_VERSION,
  DlcCatalog,
  DlcPackManifest,
  PACK_ID_PATTERN,
  buildCatalogEntry,
  validatePackManifest,
} from '../services/dlcFormat';
import type { PublishRequest, PublishResponse, StudioDraft, StudioPackSummary } from './draft';
import { STUDIO_API, STUDIO_HEADER } from './draft';

const MAX_BODY_BYTES = 25 * 1024 * 1024;
const ART_FILE_PATTERN = /^(\d+)\.(jpg|webp|png)$/;
const MIME: Record<string, string> = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Archivo demasiado grande (máx. 25 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson<T>(req: IncomingMessage): Promise<T> {
  try {
    return JSON.parse((await readBody(req)).toString('utf8')) as T;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'JSON no válido.');
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function studioApi(repoRoot: string): Plugin {
  const srcRoot = resolve(repoRoot, 'dlc-src');
  const publicRoot = resolve(repoRoot, 'public', 'dlc');

  const packSrcDir = (id: string) => join(srcRoot, id);
  const packPublicDir = (id: string) => join(publicRoot, id);
  const assertPackId = (id: string) => {
    if (!PACK_ID_PATTERN.test(id)) throw new HttpError(400, 'Identificador de paquete no válido.');
  };

  const listDirs = (root: string) => existsSync(root)
    ? readdirSync(root).filter(name => PACK_ID_PATTERN.test(name) && statSync(join(root, name)).isDirectory())
    : [];

  const readPublished = (id: string): DlcPackManifest | null => {
    const path = join(packPublicDir(id), 'pack.json');
    if (!existsSync(path)) return null;
    return validatePackManifest(JSON.parse(readFileSync(path, 'utf8'))).manifest;
  };

  // Borrador guardado o, si el paquete solo existe publicado, uno reconstruido.
  const readDraft = (id: string): StudioDraft | null => {
    const path = join(packSrcDir(id), 'draft.json');
    if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8')) as StudioDraft;
    const published = readPublished(id);
    if (!published) return null;
    return {
      schema: 1,
      pack: {
        id: published.id,
        name: published.name,
        description: published.description,
        icon: published.icon,
        color: published.color,
      },
      cards: published.cards.map(card => ({
        id: card.id,
        name: card.name,
        year: card.year,
        bibleRef: card.bibleRef || '',
        publishedImage: card.image,
      })),
      publishedVersion: published.version,
      publishedAt: published.updatedAt,
    };
  };

  const rebuildCatalog = () => {
    mkdirSync(publicRoot, { recursive: true });
    const packs = listDirs(publicRoot)
      .map(id => {
        const manifest = readPublished(id);
        if (!manifest) return null;
        const sizeBytes = manifest.cards.reduce((total, card) => {
          const path = join(packPublicDir(id), card.image);
          return total + (existsSync(path) ? statSync(path).size : 0);
        }, 0);
        const draft = existsSync(join(packSrcDir(id), 'draft.json')) ? readDraft(id) : null;
        return buildCatalogEntry(manifest, sizeBytes, draft?.pack.coverCardId);
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => a.yearRange[0] - b.yearRange[0]);
    const catalog: DlcCatalog = { schema: DLC_SCHEMA_VERSION, generatedAt: new Date().toISOString(), packs };
    writeJson(join(publicRoot, 'index.json'), catalog);
  };

  const handle = async (req: IncomingMessage, res: ServerResponse, path: string) => {
    const method = req.method || 'GET';
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);

    // GET /packs
    if (parts.length === 1 && parts[0] === 'packs' && method === 'GET') {
      const ids = new Set([...listDirs(srcRoot), ...listDirs(publicRoot)]);
      const summaries: StudioPackSummary[] = [];
      for (const id of ids) {
        const draft = readDraft(id);
        if (!draft) continue;
        summaries.push({
          id,
          name: draft.pack.name,
          icon: draft.pack.icon,
          cardIds: draft.cards.map(card => card.id),
          publishedVersion: draft.publishedVersion,
        });
      }
      summaries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      return send(res, 200, summaries);
    }

    if (parts[0] !== 'packs' || !parts[1]) throw new HttpError(404, 'Ruta desconocida.');
    const id = parts[1];
    assertPackId(id);

    // GET|PUT /packs/:id
    if (parts.length === 2) {
      if (method === 'GET') {
        const draft = readDraft(id);
        if (!draft) throw new HttpError(404, 'El paquete no existe.');
        return send(res, 200, draft);
      }
      if (method === 'PUT') {
        const draft = await readJson<StudioDraft>(req);
        if (draft?.schema !== 1 || draft.pack?.id !== id || !Array.isArray(draft.cards)) {
          throw new HttpError(400, 'Borrador con formato incorrecto.');
        }
        mkdirSync(packSrcDir(id), { recursive: true });
        writeJson(join(packSrcDir(id), 'draft.json'), draft);
        return send(res, 200, { ok: true });
      }
    }

    // GET|PUT /packs/:id/art/:file   (ilustraciones originales)
    if (parts.length === 4 && parts[2] === 'art') {
      const match = ART_FILE_PATTERN.exec(parts[3]);
      if (!match) throw new HttpError(400, 'Nombre de ilustración no válido.');
      const artDir = join(packSrcDir(id), 'art');
      const file = join(artDir, parts[3]);
      if (method === 'GET') {
        if (!existsSync(file)) throw new HttpError(404, 'Ilustración no encontrada.');
        res.statusCode = 200;
        res.setHeader('Content-Type', MIME[match[2]]);
        res.setHeader('Cache-Control', 'no-store');
        return res.end(readFileSync(file));
      }
      if (method === 'PUT') {
        const body = await readBody(req);
        if (body.length === 0) throw new HttpError(400, 'Archivo vacío.');
        mkdirSync(artDir, { recursive: true });
        // Una sola ilustración por carta: se borran las de otras extensiones
        for (const ext of Object.keys(MIME)) {
          const other = join(artDir, `${match[1]}.${ext}`);
          if (ext !== match[2] && existsSync(other)) unlinkSync(other);
        }
        writeFileSync(file, body);
        return send(res, 200, { file: `art/${parts[3]}` });
      }
    }

    // PUT /packs/:id/cards/:file   (imagen de carta ya compuesta)
    if (parts.length === 4 && parts[2] === 'cards' && method === 'PUT') {
      const relative = `cards/${parts[3]}`;
      if (!CARD_IMAGE_PATTERN.test(relative)) throw new HttpError(400, 'Nombre de imagen no válido.');
      const body = await readBody(req);
      if (body.length === 0) throw new HttpError(400, 'Imagen vacía.');
      mkdirSync(join(packPublicDir(id), 'cards'), { recursive: true });
      writeFileSync(join(packPublicDir(id), relative), body);
      return send(res, 200, { image: relative });
    }

    // POST /packs/:id/publish
    if (parts.length === 3 && parts[2] === 'publish' && method === 'POST') {
      const { manifest: raw, coverCardId } = await readJson<PublishRequest>(req);
      const takenIds = new Map<number, string>(CARD_DATA.map(card => [card.id, 'el mazo base']));
      for (const otherId of listDirs(publicRoot)) {
        if (otherId === id) continue;
        readPublished(otherId)?.cards.forEach(card => takenIds.set(card.id, `el paquete «${otherId}»`));
      }
      const { manifest, issues } = validatePackManifest(raw, takenIds);
      if (!manifest) throw new HttpError(422, issues.filter(issue => issue.level === 'error').map(issue => issue.message).join('\n'));
      if (manifest.id !== id) throw new HttpError(400, 'El manifiesto no corresponde a este paquete.');

      const dir = packPublicDir(id);
      const missing = manifest.cards.filter(card => !existsSync(join(dir, card.image)));
      if (missing.length) throw new HttpError(422, `Faltan imágenes: ${missing.map(card => card.image).join(', ')}`);

      // Elimina imágenes de versiones anteriores que ya no se usan
      const used = new Set(manifest.cards.map(card => card.image.slice('cards/'.length)));
      let removedFiles = 0;
      for (const file of readdirSync(join(dir, 'cards'))) {
        if (!used.has(file)) {
          unlinkSync(join(dir, 'cards', file));
          removedFiles++;
        }
      }

      writeJson(join(dir, 'pack.json'), manifest);
      const draftPath = join(packSrcDir(id), 'draft.json');
      if (existsSync(draftPath) && coverCardId !== undefined) {
        const draft = JSON.parse(readFileSync(draftPath, 'utf8')) as StudioDraft;
        draft.pack.coverCardId = coverCardId;
        writeJson(draftPath, draft);
      }
      rebuildCatalog();
      const sizeBytes = manifest.cards.reduce((total, card) => total + statSync(join(dir, card.image)).size, 0);
      const response: PublishResponse = { version: manifest.version, sizeBytes, removedFiles };
      return send(res, 200, response);
    }

    // POST /packs/:id/unpublish   (retira el paquete de la web; el borrador se conserva)
    if (parts.length === 3 && parts[2] === 'unpublish' && method === 'POST') {
      const dir = packPublicDir(id);
      if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
      rebuildCatalog();
      const draftPath = join(packSrcDir(id), 'draft.json');
      if (existsSync(draftPath)) {
        const draft = JSON.parse(readFileSync(draftPath, 'utf8')) as StudioDraft;
        draft.cards = draft.cards.map(({ publishedImage: _image, publishedSignature: _signature, publishedRenderKey: _renderKey, ...card }) => card);
        writeJson(draftPath, draft);
      }
      return send(res, 200, { ok: true });
    }

    throw new HttpError(404, 'Ruta desconocida.');
  };

  return {
    name: 'jw-studio-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (!url.pathname.startsWith(`${STUDIO_API}/`)) return next();
        // Cabecera propia: un sitio web ajeno no puede enviarla sin preflight CORS,
        // así que no puede escribir en el disco a través del estudio.
        if (req.headers[STUDIO_HEADER] !== '1') return send(res, 403, { error: 'Petición no autorizada.' });
        handle(req, res, url.pathname.slice(STUDIO_API.length)).catch((error: unknown) => {
          const status = error instanceof HttpError ? error.status : 500;
          const message = error instanceof Error ? error.message : 'Error inesperado.';
          if (status === 500) console.error('[studio]', error);
          send(res, status, { error: message });
        });
      });
    },
  };
}
