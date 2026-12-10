import { describe, expect, it } from 'vitest';
import { MAX_ITEM_QUANTITY } from './room-scanner.logic';
import { parseScanAnswer, roomScannerPrompt } from './room-scanner.prompt';

describe('parseScanAnswer', () => {
  it('accepts a good answer', () => {
    const answer = parseScanAnswer({
      roomType: 'Hall',
      estimatedAreaM2: 120.4,
      placements: [{ kind: 'stage', item: 'Stage', x: 50, y: 20, photoIndex: 1, reason: 'Far wall' }],
      products: [{ kind: 'chair', query: 'chair', quantity: 60 }],
    });

    expect(answer).toEqual({
      roomType: 'Hall',
      estimatedAreaM2: 120,
      placements: [{ kind: 'stage', item: 'Stage', x: 50, y: 20, photoIndex: 1, reason: 'Far wall' }],
      products: [{ kind: 'chair', query: 'chair', quantity: 60 }],
    });
  });

  it('keeps the dots inside the photo and an unknown kind becomes "other"', () => {
    const answer = parseScanAnswer({ placements: [{ kind: 'fireworks', item: 'Fireworks', x: 1500, y: -20 }] });

    expect(answer.placements[0]).toMatchObject({ kind: 'other', x: 100, y: 0, photoIndex: 0, reason: '' });
  });

  it('understands a 0-1000 grid, so the dots do not pile up in one corner', () => {
    const answer = parseScanAnswer({
      placements: [{ kind: 'stage', item: 'Stage', x: 500, y: 200 }, { kind: 'chair', item: 'Chairs', x: 250, y: 800 }, { kind: 'sound', item: 'Speakers', x: 900, y: 450 }],
    });

    expect(answer.placements.map((placement) => [placement.x, placement.y])).toEqual([[50, 20], [25, 80], [90, 45]]);
  });

  it('understands fractions between 0 and 1', () => {
    const answer = parseScanAnswer({ placements: [{ kind: 'stage', item: 'Stage', x: 0.5, y: 0.2 }, { kind: 'chair', item: 'Chairs', x: 0.25, y: 0.8 }] });

    expect(answer.placements.map((placement) => [placement.x, placement.y])).toEqual([[50, 20], [25, 80]]);
  });

  it('leaves normal percent answers alone', () => {
    const answer = parseScanAnswer({ placements: [{ kind: 'stage', item: 'Stage', x: 50, y: 20 }, { kind: 'chair', item: 'Chairs', x: 1, y: 1 }] });

    expect(answer.placements.map((placement) => [placement.x, placement.y])).toEqual([[50, 20], [1, 1]]);
  });

  it('skips placements without a name or a position, and products without a search', () => {
    const answer = parseScanAnswer({
      placements: [{ kind: 'stage', item: '', x: 1, y: 1 }, { kind: 'stage', item: 'Stage', x: 'left', y: 1 }, { kind: 'screen', item: 'Screen', x: 10, y: 10 }],
      products: [{ kind: 'chair', query: '', quantity: 5 }, { kind: 'chair', query: 'chair', quantity: 0 }, { kind: 'chair', query: 'chair', quantity: 5 }],
    });

    expect(answer.placements.map((placement) => placement.item)).toEqual(['Screen']);
    expect(answer.products).toHaveLength(1);
  });

  it('limits a huge quantity and gives no area when the guess is not sensible', () => {
    const answer = parseScanAnswer({ estimatedAreaM2: -5, products: [{ kind: 'chair', query: 'chair', quantity: 99999 }] });

    expect(answer.products[0].quantity).toBe(MAX_ITEM_QUANTITY);
    expect(answer.estimatedAreaM2).toBeNull();
    expect(answer.roomType).toBe('Room');
  });

  it('throws when the answer is empty or has nothing usable', () => {
    expect(() => parseScanAnswer(null)).toThrow();
    expect(() => parseScanAnswer({})).toThrow('no placement and no product');
  });
});

describe('the mock answer', () => {
  it('is a valid answer, and its dots stay on the photos that exist', () => {
    const answer = parseScanAnswer(roomScannerPrompt.mockAnswer?.({ photoCount: 1 }));

    expect(answer.placements.length).toBeGreaterThan(0);
    expect(answer.placements.every((placement) => placement.photoIndex === 0)).toBe(true);
    expect(answer.products.length).toBeGreaterThan(0);
  });

  it('tells the AI how many photos there are', () => {
    expect(roomScannerPrompt.buildPrompt({ photoCount: 2 })).toContain('2 photo(s)');
  });
});
