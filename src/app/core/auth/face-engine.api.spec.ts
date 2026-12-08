import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real library needs a native TensorFlow build and cannot run in tests, so we give the engine a fake Human.
const humanFake = vi.hoisted(() => ({
  constructed: vi.fn(),
  load: vi.fn(),
  detect: vi.fn(),
  similarity: vi.fn(),
}));

vi.mock('@vladmandic/human', () => ({
  Human: class {
    match = { similarity: humanFake.similarity };
    constructor(config: unknown) {
      humanFake.constructed(config);
    }
    load = humanFake.load;
    detect = humanFake.detect;
  },
}));

import { FaceEngineApi, MIN_REAL_PERSON_SCORE, toFaceScan } from './face-engine.api';

describe('toFaceScan', () => {
  it('accepts one face when anti-spoof and liveness both pass', () => {
    const scan = toFaceScan([{ embedding: [0.1, 0.2], real: MIN_REAL_PERSON_SCORE, live: 0.9 }]);

    expect(scan).toEqual({ facesFound: 1, embedding: [0.1, 0.2], isRealPerson: true });
  });

  it.each([
    ['anti-spoof is too low', { real: 0.1, live: 0.9 }],
    ['liveness is too low', { real: 0.9, live: 0.1 }],
    ['the scores are missing', {}],
  ])('does not count the person as real when %s', (_reason, scores) => {
    expect(toFaceScan([{ embedding: [1], ...scores }]).isRealPerson).toBe(false);
  });

  it('gives no numbers when there is no face', () => {
    expect(toFaceScan([])).toEqual({ facesFound: 0, embedding: null, isRealPerson: false });
  });

  it('gives no numbers when there are two faces', () => {
    const scan = toFaceScan([
      { embedding: [1], real: 0.9, live: 0.9 },
      { embedding: [2], real: 0.9, live: 0.9 },
    ]);

    expect(scan).toEqual({ facesFound: 2, embedding: null, isRealPerson: false });
  });
});

describe('FaceEngineApi', () => {
  const stopTrack = vi.fn();
  const getUserMedia = vi.fn();
  let engine: FaceEngineApi;

  beforeEach(() => {
    vi.resetAllMocks();
    stopTrack.mockReset();
    getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    // jsdom cannot play a video: pretend it started.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    humanFake.load.mockResolvedValue(undefined);
    humanFake.detect.mockResolvedValue({ face: [{ embedding: [0.5], real: 0.9, live: 0.9 }] });
    engine = new FaceEngineApi();
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
  });

  it('says the camera is supported only when the browser has getUserMedia', () => {
    expect(engine.isCameraSupported()).toBe(true);

    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
    expect(engine.isCameraSupported()).toBe(false);
  });

  it('scans one picture, turns the answer into a FaceScan and stops the camera', async () => {
    const scan = await engine.scanFace();

    expect(scan).toEqual({ facesFound: 1, embedding: [0.5], isRealPerson: true });
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it('configures only what face unlock needs and loads the models from /models/human/', async () => {
    await engine.scanFace();

    const config = humanFake.constructed.mock.calls[0][0];
    expect(config.modelBasePath).toBe('/models/human/');
    expect(config.face).toMatchObject({ detector: { maxDetected: 2 }, description: { enabled: true }, antispoof: { enabled: true }, liveness: { enabled: true } });
    expect(config.body.enabled).toBe(false);
    expect(config.hand.enabled).toBe(false);
  });

  it('loads the library only once for several scans', async () => {
    await engine.scanFace();
    await engine.scanFace();

    expect(humanFake.constructed).toHaveBeenCalledTimes(1);
    expect(humanFake.load).toHaveBeenCalledTimes(1);
  });

  it('stops the camera even when the scan fails', async () => {
    humanFake.detect.mockRejectedValue(new Error('model crashed'));

    await expect(engine.scanFace()).rejects.toThrow('model crashed');
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it('passes a camera permission error on unchanged', async () => {
    getUserMedia.mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));

    await expect(engine.scanFace()).rejects.toMatchObject({ name: 'NotAllowedError' });
  });

  it('shows the camera in the given video element instead of a hidden one', async () => {
    const preview = document.createElement('video');

    await engine.scanFace({ preview });

    expect(preview.srcObject).toBeTruthy();
  });

  it('stops with an AbortError and releases the camera when the scan is cancelled', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(engine.scanFace({ signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it('tries to load the library again after a failed load', async () => {
    humanFake.load.mockRejectedValueOnce(new Error('models missing'));

    await expect(engine.scanFace()).rejects.toThrow('models missing');
    await expect(engine.scanFace()).resolves.toMatchObject({ facesFound: 1 });
  });

  it('compares two faces with the library', async () => {
    humanFake.similarity.mockReturnValue(0.77);

    await expect(engine.similarity([1], [2])).resolves.toBe(0.77);
    expect(humanFake.similarity).toHaveBeenCalledWith([1], [2]);
  });
});
