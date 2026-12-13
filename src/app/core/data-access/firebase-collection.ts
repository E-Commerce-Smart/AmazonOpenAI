// OWNER: Wadea (wadea) — reads and writes ONE collection that stays in Firebase Realtime Database (data/<collection>/<id>).
// Used by MockApiRepository for FIREBASE_COLLECTIONS (users, orders, rentals, payments, aiRuns, notifications, reviews), protected by
// database.rules.json. A page never uses this file: it keeps calling its repository as before.
//
// The Realtime Database does not store empty lists or empty objects, so the repository puts `[]` back after reading.
import { databasePaths } from '@core/firebase/database-paths';
import type { RealtimeDbService } from '@core/firebase/realtime-db.service';

/** The database refuses `undefined`, so drop every field that has no value. */
function withoutUndefined<V>(value: V): V {
  return JSON.parse(JSON.stringify(value)) as V;
}

function notFound(collection: string, id: string): Error {
  return Object.assign(new Error(`${collection}/${id} was not found`), { status: 404 });
}

export class FirebaseCollection<T extends { id: string; createdAt: string; updatedAt: string }> {
  constructor(
    private readonly database: RealtimeDbService,
    private readonly collection: string,
  ) {}

  /** Every row of the collection, each with its id. */
  async readAll(): Promise<T[]> {
    const stored = await this.database.read<Record<string, T | null>>(databasePaths.collection(this.collection));
    const rows: T[] = [];
    for (const [id, row] of Object.entries(stored ?? {})) {
      if (row) rows.push({ ...row, id });
    }
    return rows;
  }

  async readOne(id: string): Promise<T> {
    const row = await this.database.read<T>(databasePaths.record(this.collection, id));
    if (!row) throw notFound(this.collection, id);
    return { ...row, id };
  }

  async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
    const now = new Date().toISOString();
    const id = this.database.newKey(databasePaths.collection(this.collection));
    const row = { ...data, id, createdAt: now, updatedAt: now } as T;
    await this.database.write(databasePaths.record(this.collection, id), withoutUndefined(row));
    return row;
  }

  /** Saves only the changed fields (the database rules check each field). */
  async update(id: string, changes: Partial<T>): Promise<T> {
    const current = await this.readOne(id);
    const updated = { ...current, ...changes, id, updatedAt: new Date().toISOString() } as T;
    await this.database.update(databasePaths.record(this.collection, id), withoutUndefined({ ...changes, updatedAt: updated.updatedAt }));
    return updated;
  }

  async remove(id: string): Promise<void> {
    await this.database.remove(databasePaths.record(this.collection, id));
  }
}
