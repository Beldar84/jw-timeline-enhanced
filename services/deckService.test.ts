import { describe, expect, it } from 'vitest';
import { deckService } from './deckService';

describe('deckService capacity', () => {
  it('keeps four cards when the selected deck has enough capacity', () => {
    expect(deckService.getInitialHandSize('complete', 6)).toBe(4);
  });

  it('adapts the hand for small thematic decks', () => {
    expect(deckService.getInitialHandSize('early_church', 2)).toBe(3);
    expect(deckService.getInitialHandSize('early_church', 6)).toBe(1);
  });
});

describe('deckService expansions', () => {
  it('merges expansion cards into the thematic decks and skips duplicated IDs', () => {
    const baseSize = deckService.getDeckById('complete')!.cards.length;
    deckService.setExpansionCards([
      { id: 113, name: 'Nace Set', year: -3896, imageUrl: '/dlc/x/cards/113-00000000.webp' },
      { id: 1, name: 'Duplicada', year: 0, imageUrl: '/dlc/x/cards/1-00000000.webp' },
      { id: 113, name: 'Repetida', year: -3000, imageUrl: '/dlc/x/cards/113-11111111.webp' },
    ]);
    expect(deckService.getDeckById('complete')!.cards).toHaveLength(baseSize + 1);
    expect(deckService.getDeckById('patriarchs')!.cards.some(card => card.id === 113)).toBe(true);
    expect(deckService.getExpansionCardCount()).toBe(1);

    deckService.setExpansionCards([]);
    expect(deckService.getDeckById('complete')!.cards).toHaveLength(baseSize);
  });
});
