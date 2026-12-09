import { describe, expect, it } from 'vitest';
import { packageBuilderPrompt, parsePackageAnswer, type PackageAnswer, type PackageInput } from './package-builder.prompt';

const good = { name: 'Wedding set', description: 'Nice set.', items: [{ id: 'p1', kind: 'product', quantity: 4 }] };
const input: PackageInput = {
  eventType: 'wedding',
  attendees: 50,
  budget: 800,
  catalog: [
    { id: 'p1', kind: 'product', name: 'Chair', unitPrice: 5 },
    { id: 'p2', kind: 'product', name: 'Table', unitPrice: 12 },
    { id: 's1', kind: 'service', name: 'Photographer', unitPrice: 150 },
  ],
};

function mockAnswerOf(value: PackageInput): PackageAnswer {
  if (!packageBuilderPrompt.mockAnswer) throw new Error('the prompt has no mock answer');
  return packageBuilderPrompt.mockAnswer(value);
}

describe('parsePackageAnswer', () => {
  it('accepts a good answer', () => {
    expect(parsePackageAnswer(good)).toEqual(good);
  });

  it('rejects an empty answer, a missing name and a package without items', () => {
    expect(() => parsePackageAnswer(null)).toThrow();
    expect(() => parsePackageAnswer({ ...good, name: '  ' })).toThrow();
    expect(() => parsePackageAnswer({ ...good, items: [] })).toThrow();
    expect(() => parsePackageAnswer({ name: 'x' })).toThrow();
  });

  it('drops items with no id or a wrong kind, and fixes bad quantities', () => {
    const answer = parsePackageAnswer({
      ...good,
      items: [null, { id: '', kind: 'product', quantity: 1 }, { id: 'a', kind: 'venue', quantity: 1 }, { id: 'b', kind: 'service', quantity: 'many' }, { id: 'c', kind: 'product', quantity: 2.7 }],
    });

    expect(answer.items).toEqual([{ id: 'b', kind: 'service', quantity: 1 }, { id: 'c', kind: 'product', quantity: 2 }]);
  });

  it('works without a description and cuts a very long one', () => {
    expect(parsePackageAnswer({ ...good, description: undefined }).description).toBe('');
    expect(parsePackageAnswer({ ...good, description: 'x'.repeat(900) }).description).toHaveLength(500);
  });

  it('keeps at most twenty items', () => {
    const many = Array.from({ length: 30 }, (_, index) => ({ id: `p${index}`, kind: 'product', quantity: 1 }));

    expect(parsePackageAnswer({ ...good, items: many }).items).toHaveLength(20);
  });
});

describe('packageBuilderPrompt', () => {
  it('names the feature and gives the AI the event and the real catalog', () => {
    const text = packageBuilderPrompt.buildPrompt(input);

    expect(packageBuilderPrompt.feature).toBe('package-builder');
    expect(text).toContain('wedding');
    expect(text).toContain('800 JOD');
    expect(text).toContain('"id":"p1"');
  });

  it('says so when there is no budget', () => {
    expect(packageBuilderPrompt.buildPrompt({ ...input, budget: null })).toContain('No budget given');
  });

  it('has a mock answer that the parser accepts again, using only ids of the catalog', () => {
    const mock = mockAnswerOf(input);

    expect(packageBuilderPrompt.parse(mock)).toEqual(mock);
    const knownIds = input.catalog.map((entry) => entry.id);
    expect(mock.items.every((item) => knownIds.includes(item.id))).toBe(true);
  });

  it('makes the mock quantity grow with the guests', () => {
    expect(mockAnswerOf({ ...input, attendees: 100 }).items[0].quantity).toBe(10);
    expect(mockAnswerOf({ ...input, attendees: 2 }).items[0].quantity).toBe(1);
  });
});
