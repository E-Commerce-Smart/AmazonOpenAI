// OWNER: Eyad (eyad) — the ONLY place that touches the camera and the face library (@vladmandic/human).
// FaceUnlockService uses this class, so tests can give it a fake one (no camera, no models).
//
// The library is about 2 MB, so it is loaded with a dynamic import() the first time somebody presses a face button.
// Its models are served by the app at /models/human/ (angular.json, Wadea).
import { Injectable } from '@angular/core';
import type { Config, FaceResult, Human } from '@vladmandic/human';

const MODELS_URL = '/models/human/';
/** The camera needs a moment to adjust its brightness; scanning the very first frame often gives a dark picture. */
const CAMERA_WARMUP_MS = 600;
/**
 * Anti-spoof and liveness give a score from 0 to 1. Both must reach this value on the SAME frame.
 * Not tuned on real cameras yet: if real faces are refused too often, lower it a little.
 */
export const MIN_REAL_PERSON_SCORE = 0.5;

/** Only what face unlock needs: one face, with anti-spoof and liveness. Everything else is switched off to stay fast. */
const HUMAN_CONFIG: Partial<Config> = {
  modelBasePath: MODELS_URL,
  face: {
    enabled: true,
    detector: { enabled: true, rotation: true, maxDetected: 2 }, // 2, so we can notice a second person
    mesh: { enabled: true },
    iris: { enabled: false },
    attention: { enabled: false },
    description: { enabled: true }, // the numbers that describe the face (the "embedding")
    emotion: { enabled: false },
    gear: { enabled: false },
    antispoof: { enabled: true },
    liveness: { enabled: true },
  },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  gesture: { enabled: false },
  segmentation: { enabled: false },
};

/** Options of one scan. Both are optional: without them the camera runs invisibly and cannot be cancelled. */
export interface FaceScanOptions {
  /** A visible <video> on the page: the person sees the live camera while we scan. */
  preview?: HTMLVideoElement;
  /** Abort it to stop the scan (the camera is closed right away). */
  signal?: AbortSignal;
}

/** What one camera picture told us. */
export interface FaceScan {
  facesFound: number;
  /** The numbers that describe the face (never a photo). Null unless exactly one face was found. */
  embedding: number[] | null;
  /** True when anti-spoof AND liveness both passed on this same frame. */
  isRealPerson: boolean;
}

/** Turns the library's answer for one picture into a FaceScan. Plain function, so it is easy to test. */
export function toFaceScan(faces: Pick<FaceResult, 'embedding' | 'real' | 'live'>[]): FaceScan {
  if (faces.length !== 1) return { facesFound: faces.length, embedding: null, isRealPerson: false };
  const [face] = faces;
  const isRealPerson = (face.real ?? 0) >= MIN_REAL_PERSON_SCORE && (face.live ?? 0) >= MIN_REAL_PERSON_SCORE;
  return { facesFound: 1, embedding: face.embedding ?? null, isRealPerson };
}

/** Cancelling is an "AbortError": the person closed the scan window, which is not a failure. */
function stopIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new DOMException('The face scan was cancelled.', 'AbortError');
}

@Injectable({ providedIn: 'root' })
export class FaceEngineApi {
  private humanPromise: Promise<Human> | null = null;

  /** False when the browser has no camera API (for example an http page that is not localhost). */
  isCameraSupported(): boolean {
    return typeof navigator.mediaDevices?.getUserMedia === 'function';
  }

  /** Opens the camera, looks at ONE picture, and always closes the camera again. */
  async scanFace(options: FaceScanOptions = {}): Promise<FaceScan> {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    try {
      stopIfAborted(options.signal);
      const video = await this.startVideo(stream, options.preview);
      const human = await this.loadHuman();
      stopIfAborted(options.signal);
      await new Promise((resolve) => setTimeout(resolve, CAMERA_WARMUP_MS));
      stopIfAborted(options.signal);
      const result = await human.detect(video);
      stopIfAborted(options.signal);
      return toFaceScan(result.face);
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }
  }

  /** How alike two face descriptions are, from 0 (different) to 1 (the same). */
  async similarity(first: number[], second: number[]): Promise<number> {
    const human = await this.loadHuman();
    return human.match.similarity(first, second);
  }

  private async startVideo(stream: MediaStream, preview?: HTMLVideoElement): Promise<HTMLVideoElement> {
    const video = preview ?? document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    return video;
  }

  private loadHuman(): Promise<Human> {
    if (!this.humanPromise) {
      this.humanPromise = this.createHuman().catch((error) => {
        this.humanPromise = null; // let the next press try again
        throw error;
      });
    }
    return this.humanPromise;
  }

  private async createHuman(): Promise<Human> {
    const { Human: HumanClass } = await import('@vladmandic/human');
    const human = new HumanClass(HUMAN_CONFIG);
    await human.load();
    return human;
  }
}
