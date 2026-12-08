// OWNER: Eyad (eyad) — keeps the face template (a list of numbers, never a photo or video) on THIS device only.
// It is never written to the database, never sent anywhere and never logged (rule from Wadea's answer, 2026-12-08).
import { Injectable } from '@angular/core';

const KEY_PREFIX = 'smart-event.face-template.';

@Injectable({ providedIn: 'root' })
export class FaceTemplateStore {
  read(uid: string): number[] | null {
    try {
      const text = localStorage.getItem(KEY_PREFIX + uid);
      return text ? this.parse(text) : null;
    } catch {
      return null; // storage blocked (private mode): act as if nothing was saved
    }
  }

  save(uid: string, template: number[]): void {
    localStorage.setItem(KEY_PREFIX + uid, JSON.stringify(template)); // may throw: the caller must know that nothing was saved
  }

  remove(uid: string): void {
    try {
      localStorage.removeItem(KEY_PREFIX + uid);
    } catch {
      // Nothing to remove.
    }
  }

  /** The text could have been edited by hand, so check that it is really a list of numbers. */
  private parse(text: string): number[] | null {
    try {
      const value: unknown = JSON.parse(text);
      const isNumberList = Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'number');
      return isNumberList ? (value as number[]) : null;
    } catch {
      return null;
    }
  }
}
