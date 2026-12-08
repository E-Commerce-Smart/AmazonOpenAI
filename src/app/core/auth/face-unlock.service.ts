// OWNER: Eyad (eyad) — camera face unlock, a CONVENIENCE LOCK for a session that is already saved on THIS device.
// A face match only lets that saved Firebase session through. It never signs anybody in alone, never creates a session,
// and never replaces the password or the passkey. Passkeys are the secure option.
//
// The face template (numbers, never a photo or video) lives only on this device (FaceTemplateStore).
import { Injectable, inject } from '@angular/core';
import { AuthError } from './auth-error';
import { FaceEngineApi, type FaceScan } from './face-engine.api';
import { FaceTemplateStore } from './face-template-store';

/** From 0 to 1. Above this the two faces count as the same person. Human's own advice is 0.5; we are stricter. */
export const FACE_MATCH_THRESHOLD = 0.6;
/** After this many pictures that do not match, we stop and ask for the password or the passkey. */
export const MAX_FACE_TRIES = 3;

@Injectable({ providedIn: 'root' })
export class FaceUnlockService {
  private readonly engine = inject(FaceEngineApi);
  private readonly templates = inject(FaceTemplateStore);

  isSupported(): boolean {
    return this.engine.isCameraSupported();
  }

  /** Looks at the face once and, if it is exactly one real face, saves its template on this device. */
  async enable(uid: string): Promise<void> {
    const scan = await this.scanWithFriendlyErrors();
    if (scan.facesFound === 0) throw new AuthError('face-not-found');
    if (scan.facesFound > 1) throw new AuthError('face-many-people');
    if (!scan.isRealPerson || !scan.embedding) throw new AuthError('face-not-live');
    try {
      this.templates.save(uid, scan.embedding);
    } catch {
      throw new AuthError('face-failed'); // the browser would not store it (for example private mode)
    }
  }

  /** Resolves when the face in front of the camera matches the saved template. Gives up after MAX_FACE_TRIES. */
  async unlock(uid: string): Promise<void> {
    const template = this.templates.read(uid);
    if (!template) throw new AuthError('face-not-set-up');

    for (let attempt = 1; attempt <= MAX_FACE_TRIES; attempt++) {
      const scan = await this.scanWithFriendlyErrors();
      if (await this.isSamePerson(scan, template)) return;
    }
    throw new AuthError('face-too-many-tries');
  }

  /** Deletes the template of this account from this device. */
  remove(uid: string): void {
    this.templates.remove(uid);
  }

  private async isSamePerson(scan: FaceScan, template: number[]): Promise<boolean> {
    // Exactly one face, and anti-spoof + liveness passed on this same picture.
    if (scan.facesFound !== 1 || !scan.isRealPerson || !scan.embedding) return false;
    const similarity = await this.engine.similarity(scan.embedding, template);
    return similarity >= FACE_MATCH_THRESHOLD;
  }

  /** Camera and model problems become one friendly message, so a page never shows a raw browser error. */
  private async scanWithFriendlyErrors(): Promise<FaceScan> {
    try {
      return await this.engine.scanFace();
    } catch (error) {
      throw this.toFaceError(error);
    }
  }

  private toFaceError(error: unknown): AuthError {
    if (error instanceof AuthError) return error;
    const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') return new AuthError('face-camera-blocked');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return new AuthError('face-unavailable');
    return new AuthError('face-failed');
  }
}
