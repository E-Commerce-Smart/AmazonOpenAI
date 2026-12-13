// OWNER: Wadea (wadea) — basic CRUD for one collection. Every generated repository extends this.
// The data lives in MockAPI (mockapi.io): one resource per collection, at <environment.mockApiUrl>/<collection>.
// EXCEPT FIREBASE_COLLECTIONS (below): the auth data (users), the money data the Stripe server reads (orders, rentals,
// payments) and the collections that grow past MockAPI's limit of 100 rows per resource (aiRuns, notifications,
// reviews). They stay in Firebase Realtime Database, protected by
// database.rules.json. A page never needs to know where its collection is stored.
//
// How to use a repository in a component:
//   private products = inject(ProductsRepository);
//   this.products.list({ status: 'published' }).subscribe((rows) => (this.items = rows));
//
// Good to know:
//   - list() downloads the whole collection and filters, searches, sorts and pages it in the browser (selectRows).
//     MockAPI's own filters are not exact ("1" also finds "10") and it answers 404 when nothing matches,
//     so doing it here keeps every page working exactly the same.
//   - Photos saved as text ("data:image/...") are made smaller before saving (shrink-photos.ts), so they fit MockAPI.
//   - A row may miss a REQUIRED list field (old data). This base puts `[]` back for those (list-fields.generated.ts),
//     so `row.images.length` is safe. Optional lists (`images?: string[]`) can be missing: write `row.images ?? []`.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { firstValueFrom, from, type Observable } from 'rxjs';
import { RealtimeDbService } from '@core/firebase/realtime-db.service';
import { environment } from '@env/environment';
import { dataChanges } from './data-changes';
import { FirebaseCollection } from './firebase-collection';
import { LIST_FIELDS } from './list-fields.generated';
import { shrinkPhotosInRow } from './shrink-photos';

export type ListParams = Record<string, string | number | boolean>;

/**
 * Collections that stay in Firebase: users = auth data; orders, rentals, payments = read and marked paid by the Stripe
 * server (functions/src/stripe*.ts); aiRuns, notifications, reviews = more than MockAPI's 100 rows.
 * Keep in step with FIREBASE_COLLECTIONS in scripts/seed-mockapi.mjs.
 */
export const FIREBASE_COLLECTIONS = ['users', 'orders', 'rentals', 'payments', 'aiRuns', 'notifications', 'reviews'];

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
 * Filters, searches, sorts and pages rows (the browser does this work, MockAPI sends the whole collection).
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

/** JSON has no `undefined`: drop every field that has no value before sending. */
function withoutUndefined<V>(value: V): V {
  return JSON.parse(JSON.stringify(value)) as V;
}

function isNotFound(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 404;
}

function notFound(collection: string, id: string): Error {
  return Object.assign(new Error(`${collection}/${id} was not found`), { status: 404 });
}

export abstract class MockApiRepository<T extends { id: string; createdAt: string; updatedAt: string }> {
  /** The collection name = the MockAPI resource name, e.g. 'products'. Set by each generated repository. */
  protected abstract readonly collection: string;
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);
  private firebase?: FirebaseCollection<T>;

  /** The required list fields of this collection, from the entity JSON. A test may override it. */
  protected listFieldPaths(): string[][] {
    return LIST_FIELDS[this.collection] ?? [];
  }

  private url(id?: string): string {
    const collectionUrl = `${environment.mockApiUrl}/${this.collection}`;
    return id ? `${collectionUrl}/${encodeURIComponent(id)}` : collectionUrl;
  }

  /** The Firebase store when this collection is auth data, otherwise null (= MockAPI). Created on first use. */
  private firebaseStore(): FirebaseCollection<T> | null {
    if (!FIREBASE_COLLECTIONS.includes(this.collection)) return null;
    this.firebase ??= new FirebaseCollection<T>(this.injector.get(RealtimeDbService), this.collection);
    return this.firebase;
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

  private async loadList(params: ListParams): Promise<T[]> {
    const firebase = this.firebaseStore();
    if (firebase) return selectRows((await firebase.readAll()).map((row) => this.withLists(row)), params);

    let rows: T[];
    try {
      rows = await firstValueFrom(this.http.get<T[]>(this.url()));
    } catch (error) {
      // MockAPI answers 404 "Not found" for an empty resource
      if (isNotFound(error)) return [];
      throw error;
    }
    return selectRows((rows ?? []).map((row) => this.withLists(row)), params);
  }

  private async loadOne(id: string): Promise<T> {
    const firebase = this.firebaseStore();
    if (firebase) return this.withLists(await firebase.readOne(id));

    try {
      return this.withLists(await firstValueFrom(this.http.get<T>(this.url(id))));
    } catch (error) {
      if (isNotFound(error)) throw notFound(this.collection, id);
      throw error;
    }
  }

  private async saveNew(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
    const firebase = this.firebaseStore();
    if (firebase) {
      const createdInFirebase = await firebase.create(data);
      dataChanges.next(this.collection);
      return this.withLists(createdInFirebase);
    }

    const now = new Date().toISOString();
    // Big photos are made smaller first: MockAPI refuses a request over about 100 KB.
    const row = await shrinkPhotosInRow(withoutUndefined({ ...data, createdAt: now, updatedAt: now }));
    // MockAPI gives the new row its id
    const created = await firstValueFrom(this.http.post<T>(this.url(), row));
    dataChanges.next(this.collection);
    return this.withLists(created);
  }

  /** Sends the whole row back (current row + changes), so the result never depends on how MockAPI merges. */
  private async saveChanges(id: string, changes: Partial<T>): Promise<T> {
    const firebase = this.firebaseStore();
    if (firebase) {
      const updatedInFirebase = await firebase.update(id, changes);
      dataChanges.next(this.collection);
      return this.withLists(updatedInFirebase);
    }

    const current = await this.loadOne(id);
    const updated = await shrinkPhotosInRow(withoutUndefined({ ...current, ...changes, id, updatedAt: new Date().toISOString() } as T));
    const saved = await firstValueFrom(this.http.put<T>(this.url(id), updated));
    dataChanges.next(this.collection);
    return this.withLists({ ...updated, ...saved });
  }

  private async removeRow(id: string): Promise<void> {
    const firebase = this.firebaseStore();
    if (firebase) {
      await firebase.remove(id);
      dataChanges.next(this.collection);
      return;
    }

    try {
      await firstValueFrom(this.http.delete(this.url(id)));
    } catch (error) {
      // already gone: deleting is still done
      if (!isNotFound(error)) throw error;
    }
    dataChanges.next(this.collection);
  }
}
