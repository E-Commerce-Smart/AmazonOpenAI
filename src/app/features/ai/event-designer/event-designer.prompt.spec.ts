import { describe, expect, it } from 'vitest';
import { MAX_ITEM_QUANTITY } from './event-designer.logic';
import { eventDesignerPrompt, parseDesignAnswer } from './event-designer.prompt';

describe('parseDesignAnswer', () => {
  it('accepts a good answer', () => {
    const answer = parseDesignAnswer({ zones: [{ name: 'Seating', items: [{ kind: 'chair', query: 'chair', quantity: 50 }] }] });

    expect(answer.zones).toEqual([{ name: 'Seating', items: [{ kind: 'chair', query: 'chair', quantity: 50 }] }]);
  });

  it('turns an unknown kind into "other" and a decimal quantity into a whole number', () => {
    const answer = parseDesignAnswer({ zones: [{ name: 'Fun', items: [{ kind: 'fireworks', query: 'fireworks', quantity: 2.6 }] }] });

    expect(answer.zones[0].items[0]).toEqual({ kind: 'other', query: 'fireworks', quantity: 3 });
  });

  it('limits a huge quantity', () => {
    const answer = parseDesignAnswer({ zones: [{ name: 'Seating', items: [{ kind: 'chair', query: 'chair', quantity: 999999 }] }] });

    expect(answer.zones[0].items[0].quantity).toBe(MAX_ITEM_QUANTITY);
  });

  it('skips items without a search or with a bad quantity, and zones left without items', () => {
    const answer = parseDesignAnswer({
      zones: [
        { name: 'Seating', items: [{ kind: 'chair', query: '', quantity: 5 }, { kind: 'chair', query: 'chair', quantity: 0 }, { kind: 'table', query: 'table', quantity: 'many' }, { kind: 'stage', query: 'stage', quantity: 1 }] },
        { name: 'Empty', items: [] },
        { name: '', items: [{ kind: 'chair', query: 'chair', quantity: 1 }] },
      ],
    });

    expect(answer.zones).toEqual([{ name: 'Seating', items: [{ kind: 'stage', query: 'stage', quantity: 1 }] }]);
  });

  it('keeps no more than 8 zones', () => {
    const zones = Array.from({ length: 12 }, (_, index) => ({ name: `Zone ${index}`, items: [{ kind: 'chair', query: 'chair', quantity: 1 }] }));

    expect(parseDesignAnswer({ zones }).zones).toHaveLength(8);
  });

  it('throws when the answer is missing or has nothing usable', () => {
    expect(() => parseDesignAnswer(null)).toThrow();
    expect(() => parseDesignAnswer({})).toThrow('zones is missing');
    expect(() => parseDesignAnswer({ zones: [{ name: 'Seating', items: [] }] })).toThrow();
  });
});

describe('the mock answer', () => {
  it('is a valid answer with seating for every guest', () => {
    const mock = eventDesignerPrompt.mockAnswer?.({ eventType: 'wedding', attendees: 80, areaSquareMeters: 200, hasPhoto: false, style: 'Modern', budget: 5000, currency: 'JOD' });

    const answer = parseDesignAnswer(mock);

    const seating = answer.zones.find((zone) => zone.name === 'Seating');
    expect(seating?.items.find((item) => item.kind === 'chair')?.quantity).toBe(80);
    expect(seating?.items.find((item) => item.kind === 'table')?.quantity).toBe(10);
  });

  it('writes the photo and the area in the prompt', () => {
    const text = eventDesignerPrompt.buildPrompt({ eventType: 'wedding', attendees: 80, areaSquareMeters: null, hasPhoto: true, style: 'Modern', budget: 5000, currency: 'JOD' });

    expect(text).toContain('A photo of the place is attached');
    expect(text).toContain('The area is not known');
  });
});
