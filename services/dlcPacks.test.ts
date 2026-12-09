// Comprueba en CI que los paquetes publicados en public/dlc son coherentes:
// manifiestos válidos, sin IDs repetidos, imágenes presentes y catálogo al día.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARD_DATA } from '../data/cards';
import { validateCatalog, validatePackManifest } from './dlcFormat';

const DLC_DIR = resolve(__dirname, '..', 'public', 'dlc');

describe('published DLC packs', () => {
  const catalogPath = join(DLC_DIR, 'index.json');

  it('has a valid catalog that lists every published pack', () => {
    expect(existsSync(catalogPath)).toBe(true);
    const { catalog, issues } = validateCatalog(JSON.parse(readFileSync(catalogPath, 'utf8')));
    expect(issues).toEqual([]);

    const packDirs = readdirSync(DLC_DIR).filter(name => statSync(join(DLC_DIR, name)).isDirectory());
    expect(catalog!.packs.map(pack => pack.id).sort()).toEqual(packDirs.sort());

    const taken = new Map<number, string>(CARD_DATA.map(card => [card.id, 'el mazo base']));
    for (const entry of catalog!.packs) {
      const raw = JSON.parse(readFileSync(join(DLC_DIR, entry.id, 'pack.json'), 'utf8'));
      const { manifest, issues: packIssues } = validatePackManifest(raw, taken);
      expect(packIssues.filter(issue => issue.level === 'error'), entry.id).toEqual([]);
      expect(manifest!.id).toBe(entry.id);
      expect(manifest!.version).toBe(entry.version);
      expect(manifest!.cards.length).toBe(entry.cardCount);
      for (const card of manifest!.cards) {
        expect(existsSync(join(DLC_DIR, entry.id, card.image)), `${entry.id}/${card.image}`).toBe(true);
        taken.set(card.id, `el paquete «${manifest!.name}»`);
      }
    }
  });
});
