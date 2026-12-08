import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FaceEngineApi, type FaceScan } from './face-engine.api';
import { FACE_MATCH_THRESHOLD, FaceUnlockService, MAX_FACE_TRIES } from './face-unlock.service';
import { FaceTemplateStore } from './face-template-store';

const engine = { isCameraSupported: vi.fn(), scanFace: vi.fn(), similarity: vi.fn() };

const GOOD_SCAN: FaceScan = { facesFound: 1, embedding: [0.1, 0.2, 0.3], isRealPerson: true };
const SAVED_TEMPLATE = [0.1, 0.2, 0.3];

describe('FaceUnlockService', () => {
  let service: FaceUnlockService;
  let templates: FaceTemplateStore;

  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    engine.isCameraSupported.mockReturnValue(true);
    TestBed.configureTestingModule({ providers: [{ provide: FaceEngineApi, useValue: engine }] });
    service = TestBed.inject(FaceUnlockService);
    templates = TestBed.inject(FaceTemplateStore);
  });

  it('is supported when the engine has a camera', () => {
    expect(service.isSupported()).toBe(true);

    engine.isCameraSupported.mockReturnValue(false);
    expect(service.isSupported()).toBe(false);
  });

  describe('enable', () => {
    it('saves the face numbers of exactly one real face on this device', async () => {
      engine.scanFace.mockResolvedValue(GOOD_SCAN);

      await service.enable('uid-1');

      expect(templates.read('uid-1')).toEqual(SAVED_TEMPLATE);
    });

    it.each([
      ['no face', { facesFound: 0, embedding: null, isRealPerson: false }, 'face-not-found'],
      ['two faces', { facesFound: 2, embedding: null, isRealPerson: false }, 'face-many-people'],
      ['a spoof (photo or screen)', { facesFound: 1, embedding: [1], isRealPerson: false }, 'face-not-live'],
    ])('refuses and saves nothing for %s', async (_name, scan, expectedCode) => {
      engine.scanFace.mockResolvedValue(scan);

      await expect(service.enable('uid-1')).rejects.toMatchObject({ code: expectedCode });
      expect(templates.read('uid-1')).toBeNull();
    });
  });

  describe('unlock', () => {
    beforeEach(() => templates.save('uid-1', SAVED_TEMPLATE));

    it('succeeds when the face matches, after one scan', async () => {
      engine.scanFace.mockResolvedValue(GOOD_SCAN);
      engine.similarity.mockResolvedValue(0.9);

      await expect(service.unlock('uid-1')).resolves.toBeUndefined();
      expect(engine.scanFace).toHaveBeenCalledTimes(1);
      expect(engine.similarity).toHaveBeenCalledWith(GOOD_SCAN.embedding, SAVED_TEMPLATE);
    });

    it('tells the window which try it is on and hands the preview and cancel signal to the camera', async () => {
      const onTry = vi.fn();
      const preview = document.createElement('video');
      const signal = new AbortController().signal;
      engine.scanFace.mockResolvedValue(GOOD_SCAN);
      engine.similarity.mockResolvedValue(0.1);

      await expect(service.unlock('uid-1', { onTry, preview, signal })).rejects.toMatchObject({ code: 'face-too-many-tries' });

      expect(onTry.mock.calls.map((call) => call[0])).toEqual([1, 2, 3]);
      expect(engine.scanFace).toHaveBeenCalledWith({ preview, signal });
    });

    it('accepts a similarity exactly at the threshold', async () => {
      engine.scanFace.mockResolvedValue(GOOD_SCAN);
      engine.similarity.mockResolvedValue(FACE_MATCH_THRESHOLD);

      await expect(service.unlock('uid-1')).resolves.toBeUndefined();
    });

    it('gives up after 3 pictures that do not match', async () => {
      engine.scanFace.mockResolvedValue(GOOD_SCAN);
      engine.similarity.mockResolvedValue(FACE_MATCH_THRESHOLD - 0.01);

      await expect(service.unlock('uid-1')).rejects.toMatchObject({ code: 'face-too-many-tries' });
      expect(MAX_FACE_TRIES).toBe(3);
      expect(engine.scanFace).toHaveBeenCalledTimes(MAX_FACE_TRIES);
    });

    it('succeeds on the second picture when the first one was bad', async () => {
      engine.scanFace.mockResolvedValueOnce({ facesFound: 0, embedding: null, isRealPerson: false }).mockResolvedValueOnce(GOOD_SCAN);
      engine.similarity.mockResolvedValue(0.9);

      await expect(service.unlock('uid-1')).resolves.toBeUndefined();
      expect(engine.scanFace).toHaveBeenCalledTimes(2);
    });

    it('never compares a spoofed face, so a photo cannot unlock', async () => {
      engine.scanFace.mockResolvedValue({ facesFound: 1, embedding: SAVED_TEMPLATE, isRealPerson: false });

      await expect(service.unlock('uid-1')).rejects.toMatchObject({ code: 'face-too-many-tries' });
      expect(engine.similarity).not.toHaveBeenCalled();
    });

    it('never compares when two faces are in the picture', async () => {
      engine.scanFace.mockResolvedValue({ facesFound: 2, embedding: null, isRealPerson: false });

      await expect(service.unlock('uid-1')).rejects.toMatchObject({ code: 'face-too-many-tries' });
      expect(engine.similarity).not.toHaveBeenCalled();
    });

    it('refuses when no face is saved on this device (and does not open the camera)', async () => {
      await expect(service.unlock('uid-2')).rejects.toMatchObject({ code: 'face-not-set-up' });
      expect(engine.scanFace).not.toHaveBeenCalled();
    });
  });

  describe('camera problems become friendly messages', () => {
    it.each([
      ['NotAllowedError', 'face-camera-blocked'],
      ['SecurityError', 'face-camera-blocked'],
      ['NotFoundError', 'face-unavailable'],
      ['OverconstrainedError', 'face-unavailable'],
      ['SomethingElse', 'face-failed'],
    ])('%s -> %s', async (errorName, expectedCode) => {
      engine.scanFace.mockRejectedValue(Object.assign(new Error('x'), { name: errorName }));

      await expect(service.enable('uid-1')).rejects.toMatchObject({ code: expectedCode });
    });
  });

  it('a cancelled scan becomes a "cancelled" error, not a failure message', async () => {
    engine.scanFace.mockRejectedValue(new DOMException('cancelled', 'AbortError'));

    await expect(service.enable('uid-1')).rejects.toMatchObject({ code: 'cancelled' });
  });

  it('remove deletes only the template of that account from this device', () => {
    templates.save('uid-1', [1]);
    templates.save('uid-2', [2]);

    service.remove('uid-1');

    expect(templates.read('uid-1')).toBeNull();
    expect(templates.read('uid-2')).toEqual([2]);
  });
});
