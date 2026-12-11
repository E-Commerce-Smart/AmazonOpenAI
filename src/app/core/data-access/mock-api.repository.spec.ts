// OWNER: Wadea (wadea) — tests of the repository base (a fake in-memory database is used, no network).
import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { RealtimeDbService } from '@core/firebase/realtime-db.service';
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

/** A tiny database in memory with the same methods as RealtimeDbService. */
class FakeDatabase {
  readonly stored: Record<string, unknown> = {};
  private counter = 0;

  async read<T>(path: string): Promise<T | null> {
    const prefix = `${path}/`;
    const children = Object.keys(this.stored).filter((key) => key.startsWith(prefix));
    if (key(this.stored, path)) return this.stored[path] as T;
    if (children.length === 0) return null;
    const result: Record<string, unknown> = {};
    for (const child of children) result[child.slice(prefix.length)] = this.stored[child];
    return result as T;
  }
  async write(path: string, value: unknown): Promise<void> {
    if (value === undefined) throw new Error('undefined is not allowed');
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

function key(object: Record<string, unknown>, path: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, path);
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

describe('MockApiRepository on the database', () => {
  let database: FakeDatabase;
  let repository: ThingsRepository;

  beforeEach(() => {
    database = new FakeDatabase();
    TestBed.configureTestingModule({
      providers: [ThingsRepository, { provide: RealtimeDbService, useValue: database }],
    });
    repository = TestBed.inject(ThingsRepository);
  });

  it('an empty collection gives an empty list', async () => {
    expect(await firstValueFrom(repository.list())).toEqual([]);
  });

  it('list also works when the database answers with a list (ids 1, 2, 3...) that has an empty first place', async () => {
    database.stored['data/things'] = [null, { id: '1', name: 'Chair', status: 'published', price: 5 }];
    const rows = await firstValueFrom(repository.list());
    expect(rows.map((row) => row.id)).toEqual(['1']);
  });

  it('create saves the row under data/<collection>/<id> with dates', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'published', price: 5 }));
    expect(created.id).toBe('key1');
    expect(created.createdAt).toBeTruthy();
    expect(database.stored['data/things/key1']).toMatchObject({ name: 'Chair', id: 'key1' });
  });

  it('create works when an optional field is undefined', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'draft', price: 1, note: undefined }));
    expect(database.stored[`data/things/${created.id}`]).not.toHaveProperty('note');
  });

  it('list gives the saved rows with their ids and applies the filters', async () => {
    await firstValueFrom(repository.create({ name: 'Chair', status: 'published', price: 5 }));
    await firstValueFrom(repository.create({ name: 'Table', status: 'draft', price: 9 }));
    const published = await firstValueFrom(repository.list({ status: 'published' }));
    expect(published.map((row) => row.name)).toEqual(['Chair']);
    expect(published[0].id).toBe('key1');
  });

  it('get returns one row, and fails with status 404 when it is missing', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'published', price: 5 }));
    expect((await firstValueFrom(repository.get(created.id))).name).toBe('Chair');
    await expect(firstValueFrom(repository.get('nothing'))).rejects.toMatchObject({ status: 404 });
  });

  it('update changes only the given fields and the update date', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'draft', price: 5 }));
    const updated = await firstValueFrom(repository.update(created.id, { status: 'published' }));
    expect(updated).toMatchObject({ name: 'Chair', status: 'published', price: 5 });
    expect(database.stored[`data/things/${created.id}`]).toMatchObject({ name: 'Chair', status: 'published' });
  });

  it('update of a missing row fails with status 404', async () => {
    await expect(firstValueFrom(repository.update('nothing', { status: 'x' }))).rejects.toMatchObject({ status: 404 });
  });

  it('delete removes the row', async () => {
    const created = await firstValueFrom(repository.create({ name: 'Chair', status: 'draft', price: 5 }));
    await firstValueFrom(repository.delete(created.id));
    expect(await firstValueFrom(repository.list())).toEqual([]);
  });
});

describe('required lists the database dropped', () => {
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
    let database: FakeDatabase;

    beforeEach(() => {
      database = new FakeDatabase();
      TestBed.configureTestingModule({ providers: [ListThingsRepository, { provide: RealtimeDbService, useValue: database }] });
      repository = TestBed.inject(ListThingsRepository);
    });

    it('list and get give [] for a required list that was not stored', async () => {
      database.stored['data/things/t1'] = { name: 'Chair', status: 'published', price: 1, pricing: { base: 1 }, options: [{ name: 'a' }] };
      const [row] = await firstValueFrom(repository.list());
      expect(row).toMatchObject({ id: 't1', tags: [], pricing: { base: 1, extras: [] }, options: [{ name: 'a', values: [] }] });
      const one = await firstValueFrom(repository.get('t1'));
      expect(one).toMatchObject({ tags: [], pricing: { extras: [] } });
    });

    it('does not change a row that already has its lists', async () => {
      database.stored['data/things/t2'] = { name: 'Table', status: 'published', price: 2, tags: ['wood'] };
      const [row] = await firstValueFrom(repository.list());
      expect((row as unknown as { tags: string[] }).tags).toEqual(['wood']);
    });
  });
});
