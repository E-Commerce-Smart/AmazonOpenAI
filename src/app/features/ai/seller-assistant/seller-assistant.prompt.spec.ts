import { describe, expect, it } from 'vitest';
import { parseListingAnswer, sellerAssistantPrompt } from './seller-assistant.prompt';

const good = { name: 'Gold chair', description: 'A nice chair.', categoryGuess: 'Furniture', keywords: ['chair', 'gold'], specs: { Color: 'Gold', Seats: 1 }, priceSuggestion: 25 };

describe('parseListingAnswer', () => {
  it('accepts a good answer, with the specs as an object', () => {
    expect(parseListingAnswer(good)).toEqual({
      name: 'Gold chair',
      description: 'A nice chair.',
      categoryGuess: 'Furniture',
      keywords: ['chair', 'gold'],
      specs: [{ label: 'Color', value: 'Gold' }, { label: 'Seats', value: '1' }],
      priceSuggestion: 25,
    });
  });

  it('accepts the specs as a list of label and value', () => {
    const answer = parseListingAnswer({ ...good, specs: [{ label: 'Color', value: 'Gold' }, { label: 5, value: 'x' }, null] });

    expect(answer.specs).toEqual([{ label: 'Color', value: 'Gold' }]);
  });

  it('throws when the name or the description is missing', () => {
    expect(() => parseListingAnswer(null)).toThrow();
    expect(() => parseListingAnswer({ ...good, name: '  ' })).toThrow('name is missing');
    expect(() => parseListingAnswer({ ...good, description: undefined })).toThrow('description is missing');
  });

  it('is calm about the optional parts', () => {
    const answer = parseListingAnswer({ name: 'Chair', description: 'Nice', keywords: 'chair', specs: 'none' });

    expect(answer).toMatchObject({ categoryGuess: '', keywords: [], specs: [], priceSuggestion: null });
  });

  it('gives no price for a price that makes no sense', () => {
    expect(parseListingAnswer({ ...good, priceSuggestion: -5 }).priceSuggestion).toBeNull();
    expect(parseListingAnswer({ ...good, priceSuggestion: 5_000_000 }).priceSuggestion).toBeNull();
    expect(parseListingAnswer({ ...good, priceSuggestion: 'cheap' }).priceSuggestion).toBeNull();
  });

  it('shortens long texts and repeated or too many keywords', () => {
    const answer = parseListingAnswer({ ...good, name: 'x'.repeat(500), keywords: ['a', 'a', ...Array.from({ length: 30 }, (_, index) => `k${index}`)] });

    expect(answer.name).toHaveLength(80);
    expect(answer.keywords).toHaveLength(12);
    expect(new Set(answer.keywords).size).toBe(12);
  });
});

describe('the mock answer', () => {
  it('is a valid answer and picks a category from the given list', () => {
    const mock = sellerAssistantPrompt.mockAnswer?.({ categoryNames: ['Furniture', 'Sound'], hasPhoto: true });

    expect(parseListingAnswer(mock).categoryGuess).toBe('Furniture');
  });

  it('keeps the text of the product that is improved', () => {
    const mock = sellerAssistantPrompt.mockAnswer?.({ categoryNames: [], hasPhoto: false, currentName: 'My chair', currentDescription: 'My text' });

    expect(mock).toMatchObject({ name: 'My chair', description: 'My text' });
  });

  it('gives the AI the real category names and says when there is no photo', () => {
    const text = sellerAssistantPrompt.buildPrompt({ categoryNames: ['Furniture', 'Sound'], hasPhoto: false, currentName: 'My chair' });

    expect(text).toContain('Furniture, Sound');
    expect(text).toContain('There is no photo');
    expect(text).toContain('Current name: My chair.');
  });
});
