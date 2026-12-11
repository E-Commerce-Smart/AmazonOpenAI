// OWNER: Wadea (wadea) — basic CRUD for one collection. Every generated repository extends this.
// The name MockApiRepository is historical: the data now lives in Firebase Realtime Database under data/<collection>/<id>.
//
// How to use a repository in a component:
//   private products = inject(ProductsRepository);
//   this.products.list({ status: 'published' }).subscribe((rows) => (this.items = rows));
//
// Good to know: the Realtime Database does not store empty lists or empty objects, so a field like
// `images: []` is saved as missing. This base puts `[]` back for every REQUIRED list field of the entity when it
// reads a row (the list of fields is generated: list-fields.generated.ts), so `row.images.length` is safe.
// Optional lists (`images?: string[]`) stay missing: write `row.images ?? []` for those.
import { inject } from '@angular/core';
import { from, type Observable } from 'rxjs';
import { databasePaths } from '@core/firebase/database-paths';
import { RealtimeDbService } from '@core/firebase/realtime-db.service';
import { dataChanges } from './data-changes';
import { LIST_FIELDS } from './list-fields.generated';

export type ListParams = Record<string, string | number | boolean>;

/** Collects every text and number inside a row (also inside nested objects and lists). */
function textOf(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join(' ');
  if (value && typeof value === 'object') return Object.values(value).map(textOf).join(' ');
  return '';
}

function compare(first: unknown, second: unknown): number {
  if (typeof first === 'number' && typeof second === 'number') return first - second;
  return String(first ?? '').localeCompare(String(second ?? ''));
}

/**
 * Filters, searches, sorts and pages rows (the browser does this work, the database sends the whole collection).
 *   - any other param (status, companyId...) must be equal to the field
 *   - search: every word must appear somewhere in the row
 *   - sortBy + order ('asc' | 'desc'), page + limit
 */
export function selectRows<T extends object>(rows: T[], params: ListParams = {}): T[] {
  const { search, sortBy, order, page, limit, ...filters } = params;
  let result = rows.filter((row) =>
    Object.entries(filters).every(([field, wanted]) => String((row as Record<string, unknown>)[field]) === String(wanted)),
  );

  const words = String(search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    result = result.filter((row) => {
      const text = textOf(row).toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }

  if (sortBy) {
    const direction = order === 'desc' ? -1 : 1;
    result = [...result].sort((a, b) => direction * compare((a as Record<string, unknown>)[String(sortBy)], (b as Record<string, unknown>)[String(sortBy)]));
  }

  if (limit) {
    const start = (Math.max(1, Number(page ?? 1)) - 1) * Number(limit);
    result = result.slice(start, start + Number(limit));
  }
  return result;
}

/** Puts `[]` where a required list is missing. A step into a list goes into each item. */
export function fillMissingList(target: unknown, path: string[]): void {
  if (!target || typeof target !== 'object') return;
  const [first, ...rest] = path;
  const record = target as Record<string, unknown>;
  if (rest.length === 0) {
    if (record[first] === undefined || record[first] === null) record[first] = [];
    return;
  }
  const next = record[first];
  if (Array.isArray(next)) next.forEach((item) => fillMissingList(item, rest));
  else fillMissingList(next, rest);
}

/** The database refuses `undefined`, so drop every field that has no value. */
function withoutUndefined<V>(value: V): V {
  return JSON.parse(JSON.stringify(value)) as V;
}

function notFound(collection: string, id: string): Error {
  return Object.assign(new Error(`${collection}/${id} was not found`), { status: 404 });
}

export abstract class MockApiRepository<T extends { id: string; createdAt: string; updatedAt: string }> {
  /** The collection name, e.g. 'products'. Set by each generated repository. */
  protected abstract readonly collection: string;
  private readonly database = inject(RealtimeDbService);

  /** The required list fields of this collection, from the entity JSON. A test may override it. */
  protected listFieldPaths(): string[][] {
    return LIST_FIELDS[this.collection] ?? [];
  }

  private withLists(row: T): T {
    for (const path of this.listFieldPaths()) fillMissingList(row, path);
    return row;
  }

  /**
   * Get many rows. Params filter, search, sort and page them:
   *   list({ companyId: '3', sortBy: 'createdAt', order: 'desc', page: 1, limit: 20, search: 'chair' })
   * An empty collection gives an empty list.
   */
  list(params: ListParams = {}): Observable<T[]> {
    return from(this.loadList(params));
  }

  /** One row by id. Fails with an error (status 404) when it does not exist. */
  get(id: string): Observable<T> {
    return from(this.loadOne(id));
  }

  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Observable<T> {
    return from(this.saveNew(data));
  }

  update(id: string, changes: Partial<T>): Observable<T> {
    return from(this.saveChanges(id, changes));
  }

  delete(id: string): Observable<void> {
    return from(this.removeRow(id));
  }

  private async removeRow(id: string): Promise<void> {
    await this.database.remove(databasePaths.record(this.collection, id));
    dataChanges.next(this.collection);
  }

  private async loadList(params: ListParams): Promise<T[]> {
    const stored = await this.database.read<Record<string, T | null>>(databasePaths.collection(this.collection));
    const rows: T[] = [];
    for (const [id, row] of Object.entries(stored ?? {})) {
      if (row) rows.push(this.withLists({ ...row, id }));
    }
    return selectRows(rows, params);
  }

  private async loadOne(id: string): Promise<T> {
    const row = await this.database.read<T>(databasePaths.record(this.collection, id));
    if (!row) throw notFound(this.collection, id);
    return this.withLists({ ...row, id });
  }

  private async saveNew(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
    const now = new Date().toISOString();
    const id = this.database.newKey(databasePaths.collection(this.collection));
    const row = { ...data, id, createdAt: now, updatedAt: now } as T;
    await this.database.write(databasePaths.record(this.collection, id), withoutUndefined(row));
    dataChanges.next(this.collection);
    return row;
  }

  private async saveChanges(id: string, changes: Partial<T>): Promise<T> {
    const current = await this.loadOne(id);
    const updated = { ...current, ...changes, id, updatedAt: new Date().toISOString() } as T;
    await this.database.update(databasePaths.record(this.collection, id), withoutUndefined({ ...changes, updatedAt: updated.updatedAt }));
    dataChanges.next(this.collection);
    return updated;
  }
}
