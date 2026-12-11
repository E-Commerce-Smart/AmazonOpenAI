// OWNER: Wadea (wadea) — tests of the repository base (a fake MockAPI in memory is used, no network).
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError, type Observable } from 'rxjs';
import { RealtimeDbService } from '@core/firebase/realtime-db.service';
import { environment } from '@env/environment';
import { MockApiRepository, fillMissingList, selectRows } from './mock-api.repository';

interface Thing {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  status: string;
  price: number;
  note?: string;
}

type Row = Record<string, unknown>;

/**
 * A tiny MockAPI in memory with the HttpClient methods the repository uses.
 * Like the real one: it gives ids 1, 2, 3..., and answers 404 for a missing row AND for an empty resource.
 */
class FakeMockApi {
  readonly resources: Record<string, Row[]> = {};
  readonly putBodies: Row[] = [];
  private counter = 0;

  get<T>(url: string): Observable<T> {
    const { rows, id } = this.find(url);
    if (id === undefined) return rows.length > 0 ? of(structuredClone(rows) as T) : this.notFound();
    const row = rows.find((item) => item['id'] === id);
    return row ? of(structuredClone(row) as T) : this.notFound();
  }

  post<T>(url: string, body: Row): Observable<T> {
    this.counter += 1;
    const row = { ...structuredClone(body), id: String(this.counter) };
    this.find(url).rows.push(row);
    return of(structuredClone(row) as T);
  }

  put<T>(url: string, body: Row): Observable<T> {
    const { rows, id } = this.find(url);
    const index = rows.findIndex((item) => item['id'] === id);
    if (index === -1) return this.notFound();
    this.putBodies.push(structuredClone(body));
    rows[index] = { ...rows[index], ...structuredClone(body) };
    return of(structuredClone(rows[index]) as T);
  }

  delete(url: string): Observable<unknown> {
    const { rows, id } = this.find(url);
    const index = rows.findIndex((item) => item['id'] === id);
    if (index === -1) return this.notFound();
    rows.splice(index, 1);
    return of({});
  }

  /** '<mockApiUrl>/things/3' -> the rows of 'things' and id '3' */
  private find(url: string): { rows: Row[]; id?: string } {
    const [collection, id] = url.slice(environment.mockApiUrl.length + 1).split('/');
    this.resources[collection] ??= [];
    return { rows: this.resources[collection], id };
  }

  private notFound<T>(): Observable<T> {
    return throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found' }));
  }
}

/** A tiny Firebase Realtime Database in memory with the methods FirebaseCollection uses. */
class FakeDatabase {
  readonly stored: Record<string, unknown> = {};
  private counter = 0;

  async read<T>(path: string): Promise<T | null> {
    if (Object.prototype.hasOwnProperty.call(this.stored, path)) return this.stored[path] as T;
    const prefix = `${path}/`;
    const children = Object.keys(this.stored).filter((key) => key.startsWith(prefix));
    if (children.length === 0) return null;
    const result: Record<string, unknown> = {};
    for (const child of children) result[child.slice(prefix.length)] = this.stored[child];
    return result as T;
  }
  async write(path: string, value: unknown): Promise<void> {
    this.stored[path] = JSON.parse(JSON.stringify(value));
  }
  async update(path: string, changes: Record<string, unknown>): Promise<void> {
    this.stored[path] = { ...(this.stored[path] as object), ...changes };
  }
  async remove(path: string): Promise<void> {
    delete this.stored[path];
  }
  newKey(): string {
    this.counter += 1;
    return `key${this.counter}`;
  }
}

/** 'users' is auth data: it must go to Firebase, not to MockAPI. */
@Injectable()
class UsersLikeRepository extends MockApiRepository<Thing> {
  protected readonly collection = 'users';
}

@Injectable()
class ThingsRepository extends MockApiRepository<Thing> {
  protected readonly collection = 'things';
}

/** Same collection, but it says which list fields are required (the real list is generated from the entity JSON). */
@Injectable()
class ListThingsRepository extends MockApiRepository<Thing> {
  protected readonly collection = 'things';
  protected override listFieldPaths(): string[][] {
    return [['tags'], ['pricing', 'extras'], ['options', 'values']];
  }
}

describe('selectRows', () => {
  const rows = [
    { name: 'Gold chair', status: 'published', price: 5 },
    { name: 'Silver chair', status: 'draft', price: 3 },
    { name: 'Round table', status: 'published', price: 20 },
  ];

  it('filters by equal fields', () => {
    expect(selectRows(rows, { status: 'published' }).map((row) => row.name)).toEqual(['Gold chair', 'Round table']);
  });

  it('a filter is exact: id 1 does not find id 10', () => {
    expect(selectRows([{ id: '1' }, { id: '10' }], { id: '1' })).toEqual([{ id: '1' }]);
  });

  it('searches with every word, ignoring capital letters', () => {
    expect(selectRows(rows, { search: 'CHAIR gold' }).map((row) => row.name)).toEqual(['Gold chair']);
  });

  it('sorts numbers and text, ascending or descending', () => {
    expect(selectRows(rows, { sortBy: 'price', order: 'desc' }).map((row) => row.price)).toEqual([20, 5, 3]);
    expect(selectRows(rows, { sortBy: 'name' }).map((row) => row.name)[0]).toBe('Gold chair');
  });

  it('pages the result', () => {
    expect(selectRows(rows, { limit: 2, page: 2 }).map((row) => row.name)).toEqual(['Round table']);
    expect(selectRows(rows, { limit: 2 })).toHaveLength(2);
  });
});

describe('MockApiRepository on MockAPI', () => {
  let api: FakeMockApi;
  let repository: ThingsRepository;

  beforeEach(() => {
    api = new FakeMockApi();
    TestBed.configureTestingModule({
      providers: [ThingsRepository, { provide: HttpClient, useValue: api }],
    });
    repository = TestBed.inject(ThingsRepository);
  });

  it('an empty resource (MockAPI answers 404) gives an empty list', async () => {
    expect(await firstValueFrom(repository.list())).toEqual([]);
  });

  it('create sends the row with dates and returns the id MockAPI gave it', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'published', price: 5 }));
    expect(created.id).toBe('1');
    expect(created.createdAt).toBeTruthy();
    expect(api.resources['things'][0]).toMatchObject({ id: '1', name: 'Chair', createdAt: created.createdAt });
  });

  it('create leaves out a field that is undefined', async () => {
    await firstValueFrom(repository.create({ name: 'Chair', status: 'draft', price: 1, note: undefined }));
    expect(api.resources['things'][0]).not.toHaveProperty('note');
  });

  it('list gives the saved rows with their ids and applies the filters', async () => {
    await firstValueFrom(repository.create({ name: 'Chair', status: 'published', price: 5 }));
    await firstValueFrom(repository.create({ name: 'Table', status: 'draft', price: 9 }));
    const published = await firstValueFrom(repository.list({ status: 'published' }));
    expect(published.map((row) => row.name)).toEqual(['Chair']);
    expect(published[0].id).toBe('1');
  });

  it('get returns one row, and fails with status 404 when it is missing', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'published', price: 5 }));
    expect((await firstValueFrom(repository.get(created.id))).name).toBe('Chair');
    await expect(firstValueFrom(repository.get('nothing'))).rejects.toMatchObject({ status: 404 });
  });

  it('update sends the whole row with the changes and a new update date', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'draft', price: 5 }));
    const updated = await firstValueFrom(repository.update(created.id, { status: 'published' }));
    expect(updated).toMatchObject({ name: 'Chair', status: 'published', price: 5 });
    expect(api.putBodies[0]).toMatchObject({ id: created.id, name: 'Chair', status: 'published', price: 5, createdAt: created.createdAt });
    expect(api.resources['things'][0]).toMatchObject({ status: 'published' });
  });

  it('update of a missing row fails with status 404', async () => {
    await expect(firstValueFrom(repository.update('nothing', { status: 'x' }))).rejects.toMatchObject({ status: 404 });
  });

  it('delete removes the row, and deleting a missing row is not an error', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'draft', price: 5 }));
    await firstValueFrom(repository.delete(created.id));
    expect(await firstValueFrom(repository.list())).toEqual([]);
    await expect(firstValueFrom(repository.delete(created.id))).resolves.toBeUndefined();
  });
});

describe('required lists that are missing', () => {
  it('fillMissingList puts [] where a list is missing and keeps a list that is there', () => {
    const row: Record<string, unknown> = { tags: ['a'], images: undefined };
    fillMissingList(row, ['tags']);
    fillMissingList(row, ['images']);
    expect(row).toEqual({ tags: ['a'], images: [] });
  });

  it('fillMissingList goes inside an object and inside each item of a list, and ignores a missing parent', () => {
    const row: Record<string, unknown> = { pricing: { base: 5 }, options: [{ name: 'a' }, { name: 'b', values: ['x'] }] };
    fillMissingList(row, ['pricing', 'extras']);
    fillMissingList(row, ['options', 'values']);
    fillMissingList(row, ['location', 'tags']);
    expect(row).toEqual({ pricing: { base: 5, extras: [] }, options: [{ name: 'a', values: [] }, { name: 'b', values: ['x'] }] });
  });

  describe('in the repository', () => {
    let repository: ListThingsRepository;
    let api: FakeMockApi;

    beforeEach(() => {
      api = new FakeMockApi();
      TestBed.configureTestingModule({ providers: [ListThingsRepository, { provide: HttpClient, useValue: api }] });
      repository = TestBed.inject(ListThingsRepository);
    });

    it('list and get give [] for a required list that is missing', async () => {
      api.resources['things'] = [{ id: 't1', name: 'Chair', status: 'published', price: 1, pricing: { base: 1 }, options: [{ name: 'a' }] }];
      const [row] = await firstValueFrom(repository.list());
      expect(row).toMatchObject({ id: 't1', tags: [], pricing: { base: 1, extras: [] }, options: [{ name: 'a', values: [] }] });
      const one = await firstValueFrom(repository.get('t1'));
      expect(one).toMatchObject({ tags: [], pricing: { extras: [] } });
    });

    it('does not change a row that already has its lists', async () => {
      api.resources['things'] = [{ id: 't2', name: 'Table', status: 'published', price: 2, tags: ['wood'] }];
      const [row] = await firstValueFrom(repository.list());
      expect((row as unknown as { tags: string[] }).tags).toEqual(['wood']);
    });
  });
});

describe('the auth data (users) stays in Firebase', () => {
  let api: FakeMockApi;
  let database: FakeDatabase;
  let repository: UsersLikeRepository;

  beforeEach(() => {
    api = new FakeMockApi();
    database = new FakeDatabase();
    TestBed.configureTestingModule({
      providers: [UsersLikeRepository, { provide: HttpClient, useValue: api }, { provide: RealtimeDbService, useValue: database }],
    });
    repository = TestBed.inject(UsersLikeRepository);
  });

  it('create writes data/users/<id> in Firebase and nothing in MockAPI', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Sara', status: 'pending', price: 0 }));
    expect(created.id).toBe('key1');
    expect(database.stored['data/users/key1']).toMatchObject({ name: 'Sara', status: 'pending' });
    expect(api.resources['users']).toBeUndefined();
  });

  it('list, get, update and delete use Firebase', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Sara', status: 'pending', price: 0 }));
    expect((await firstValueFrom(repository.list({ status: 'pending' }))).map((row) => row.id)).toEqual(['key1']);
    expect((await firstValueFrom(repository.get(created.id))).name).toBe('Sara');
    await firstValueFrom(repository.update(created.id, { status: 'active' }));
    expect(database.stored['data/users/key1']).toMatchObject({ status: 'active' });
    await firstValueFrom(repository.delete(created.id));
    expect(await firstValueFrom(repository.list())).toEqual([]);
    expect(api.resources['users']).toBeUndefined();
  });

  it('get of a missing user fails with status 404', async () => {
    await expect(firstValueFrom(repository.get('nobody'))).rejects.toMatchObject({ status: 404 });
  });
});
