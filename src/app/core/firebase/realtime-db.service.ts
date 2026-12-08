// OWNER: Wadea (wadea) — a tiny, typed wrapper around Firebase Realtime Database.
// Use the paths from database-paths.ts. Only core/auth (Eyad) uses it: it stores passkeys (fingerprint / Face ID).
import { Injectable, inject } from '@angular/core';
import { get, onValue, push, ref, remove, set, update } from 'firebase/database';
import { FirebaseService } from './firebase.service';

@Injectable({ providedIn: 'root' })
export class RealtimeDbService {
  private readonly firebase = inject(FirebaseService);

  private refOf(path: string) {
    return ref(this.firebase.database, path);
  }

  /** Reads the data at a path once. Returns null when nothing is stored there. */
  async read<T>(path: string): Promise<T | null> {
    const snapshot = await get(this.refOf(path));
    return snapshot.exists() ? (snapshot.val() as T) : null;
  }

  /** Makes a new unique id for a row inside a collection path. Nothing is saved yet. */
  newKey(collectionPath: string): string {
    return push(this.refOf(collectionPath)).key as string;
  }

  /** Writes a value at a path (replaces what was there). */
  async write(path: string, value: unknown): Promise<void> {
    await set(this.refOf(path), value);
  }

  /** Changes only the listed fields, the others stay as they are. */
  async update(path: string, changes: Record<string, unknown>): Promise<void> {
    await update(this.refOf(path), changes);
  }

  /** Deletes the data at a path. */
  async remove(path: string): Promise<void> {
    await remove(this.refOf(path));
  }

  /** Calls onChange now and every time the data changes. Returns a function that stops listening. */
  listen<T>(path: string, onChange: (value: T | null) => void): () => void {
    return onValue(this.refOf(path), (snapshot) => onChange(snapshot.exists() ? (snapshot.val() as T) : null));
  }
}
