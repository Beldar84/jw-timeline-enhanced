import { describe, expect, it } from 'vitest';
import {
  buildCatalogEntry,
  dlcCardToGameCard,
  formatCardYear,
  validateCatalog,
  validatePackManifest,
} from './dlcFormat';

const validPack = () => ({
  schema: 1,
  id: 'genealogias',
  name: 'Genealogías',
  description: 'De Adán a Abrahán',
  icon: '🌳',
  color: 'olive',
  version: 2,
  updatedAt: '2026-09-26T10:00:00.000Z',
  cards: [
    { id: 113, name: 'Nace Set', year: -3896, bibleRef: 'Génesis 5:3', image: 'cards/113-1a2b3c4d.webp' },
    { id: 114, name: 'Nace Enós', year: -3791, image: 'cards/114-0f0f0f0f.jpg' },
  ],
});

describe('validatePackManifest', () => {
  it('accepts a well-formed pack', () => {
    const { manifest, issues } = validatePackManifest(validPack());
    expect(issues.filter(issue => issue.level === 'error')).toEqual([]);
    expect(manifest?.cards).toHaveLength(2);
    expect(manifest?.cards[1].bibleRef).toBeUndefined();
  });

  it('rejects IDs that collide with the base deck or other packs', () => {
    const pack = validPack();
    pack.cards[0].id = 20;
    pack.cards[0].image = 'cards/20-1a2b3c4d.webp';
    const taken = new Map([[114, 'el paquete «Reyes»']]);
    const { manifest, issues } = validatePackManifest(pack, taken);
    expect(manifest).toBeNull();
    expect(issues.map(issue => issue.message).join(' ')).toMatch(/≥ 113/);
    expect(issues.map(issue => issue.message).join(' ')).toMatch(/Reyes/);
  });

  it('rejects unsafe image paths, bad years and duplicated IDs', () => {
    const pack = validPack();
    pack.cards[0].image = '../../index.html';
    pack.cards[1].year = 12.5;
    pack.cards.push({ ...pack.cards[1], year: 10 });
    const { manifest, issues } = validatePackManifest(pack);
    expect(manifest).toBeNull();
    expect(issues.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects invalid pack identifiers', () => {
    expect(validatePackManifest({ ...validPack(), id: '../evil' }).manifest).toBeNull();
    expect(validatePackManifest({ ...validPack(), id: 'Con Mayúsculas' }).manifest).toBeNull();
  });
});

describe('catalog helpers', () => {
  it('builds a catalog entry that validates', () => {
    const { manifest } = validatePackManifest(validPack());
    const entry = buildCatalogEntry(manifest!, 12345, 114);
    expect(entry.cover).toBe('cards/114-0f0f0f0f.jpg');
    expect(entry.yearRange).toEqual([-3896, -3791]);
    const { catalog, issues } = validateCatalog({ schema: 1, generatedAt: 'x', packs: [entry] });
    expect(issues).toEqual([]);
    expect(catalog?.packs[0].cardCount).toBe(2);
  });

  it('maps pack cards to game cards with absolute image URLs', () => {
    const card = dlcCardToGameCard('genealogias', validPack().cards[0]);
    expect(card.imageUrl).toBe('/dlc/genealogias/cards/113-1a2b3c4d.webp');
    expect(card.bibleRef).toBe('Génesis 5:3');
  });

  it('formats years like the game', () => {
    expect(formatCardYear(-1943)).toBe('1.943 a.e.c.');
    expect(formatCardYear(33)).toBe('33 e.c.');
    expect(formatCardYear(-14_000_000_000)).toBe('14.000 M a.e.c.');
  });
});
