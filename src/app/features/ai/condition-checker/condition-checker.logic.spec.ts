import { describe, expect, it } from 'vitest';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import {
  confidencePercent,
  inspectionChanges,
  inspectionEntry,
  isLowConfidence,
  itemLabel,
  itemsOfProduct,
  labelOfCondition,
  sortedFindings,
  type InspectionRecord,
} from './condition-checker.logic';

const item = { id: 'i1', productId: 'p1', code: 'QR-1', condition: 'good', status: 'available', location: 'Store', history: [] } as unknown as InventoryItem;
const products = [{ id: 'p1', name: 'Gold chair' }] as Product[];

const record: InspectionRecord = {
  rating: 'fair',
  suggestedRating: 'fair',
  confidence: 0.8,
  findings: [
    { type: 'wear', severity: 'low', note: 'Light wear.' },
    { type: 'crack', severity: 'high', note: 'Crack on the leg.' },
  ],
  moment: 'after',
  companyNote: '  Looked myself  ',
  byUserId: 'u1',
  now: new Date('2026-12-09T10:00:00.000Z'),
};

describe('condition checker logic', () => {
  it('writes the condition in words', () => {
    expect(labelOfCondition('needs-repair')).toBeTruthy();
    expect(labelOfCondition('good')).not.toBe(labelOfCondition('damaged'));
  });

  it('labels an item with its product name and code', () => {
    expect(itemLabel(item, products)).toBe('Gold chair — QR-1');
    expect(itemLabel({ ...item, productId: 'zzz' }, products)).toBe('Unknown product — QR-1');
  });

  it('keeps only the items of the linked product', () => {
    const other = { ...item, id: 'i2', productId: 'p2' };

    expect(itemsOfProduct([item, other], 'p2')).toEqual([other]);
    expect(itemsOfProduct([item, other], null)).toHaveLength(2);
  });

  it('puts the worst findings first without changing the original list', () => {
    const findings = [...record.findings, { type: 'stain' as const, severity: 'medium' as const, note: 'Stain.' }];

    expect(sortedFindings(findings).map((finding) => finding.severity)).toEqual(['high', 'medium', 'low']);
    expect(findings[0].severity).toBe('low');
  });

  it('turns the confidence into a percent and flags a low one', () => {
    expect(confidencePercent(0.756)).toBe(76);
    expect(confidencePercent(4)).toBe(100);
    expect(confidencePercent(-1)).toBe(0);
    expect(isLowConfidence(0.49)).toBe(true);
    expect(isLowConfidence(0.5)).toBe(false);
  });

  it('writes a history line for a confirmed suggestion', () => {
    const entry = inspectionEntry(record);

    expect(entry).toMatchObject({ at: '2026-12-09T10:00:00.000Z', action: 'inspection', byUserId: 'u1' });
    expect(entry.notes).toContain('after the rental');
    expect(entry.notes).toContain('confirmed AI suggestion');
    expect(entry.notes).toContain('80% sure');
    expect(entry.notes).toContain('high crack, low wear');
    expect(entry.notes).toContain('Note: Looked myself');
  });

  it('says when the company changed the rating', () => {
    const entry = inspectionEntry({ ...record, rating: 'damaged' });

    expect(entry.notes).toContain('changed by the company');
    expect(entry.notes).toContain('AI suggested');
  });

  it('says there were no findings and skips an empty note', () => {
    const entry = inspectionEntry({ ...record, findings: [], companyNote: '   ' });

    expect(entry.notes).toContain('No findings.');
    expect(entry.notes).not.toContain('Note:');
  });

  it('keeps the history line short', () => {
    expect(inspectionEntry({ ...record, companyNote: 'x'.repeat(2000) }).notes?.length).toBeLessThanOrEqual(500);
  });

  it('changes only the condition and adds one history line', () => {
    const entry = inspectionEntry(record);
    const old = { at: 'before', action: 'move' as const, byUserId: 'u0' };
    const changes = inspectionChanges({ ...item, history: [old] }, 'fair', entry);

    expect(Object.keys(changes).sort()).toEqual(['condition', 'history']);
    expect(changes.condition).toBe('fair');
    expect(changes.history).toEqual([old, entry]);
  });

  it('works for an item whose history is missing', () => {
    const changes = inspectionChanges({ ...item, history: undefined } as unknown as InventoryItem, 'good', inspectionEntry(record));

    expect(changes.history).toHaveLength(1);
  });
});
