// OWNER: Wadea (wadea). Proves that every library we installed can be loaded, so a broken install is found by `npm test`.
import { describe, expect, it } from 'vitest';

// Loading a big library is slow while the whole suite runs in parallel: 5 s (the default) timed out on @zxing/browser.
const LIBRARY_LOAD_TIMEOUT_MS = 30_000;

describe('installed libraries', { timeout: LIBRARY_LOAD_TIMEOUT_MS }, () => {
  it('firebase (login only) loads', async () => {
    const auth = await import('firebase/auth');
    expect(typeof auth.getAuth).toBe('function');
  });

  it('@simplewebauthn/browser (fingerprint / Face ID passkeys) loads', async () => {
    const webauthn = await import('@simplewebauthn/browser');
    expect(typeof webauthn.startRegistration).toBe('function');
    expect(typeof webauthn.startAuthentication).toBe('function');
  });

  it('@vladmandic/human (camera face unlock) loads', async () => {
    // The browser build is loaded on purpose: the default (node) build needs a native TensorFlow package.
    const humanLibrary = await import('../../../node_modules/@vladmandic/human/dist/human.esm.js');
    expect(typeof humanLibrary.Human).toBe('function');
  });

  it('qrcode (QR codes for inventory) makes a QR image', async () => {
    const qr = await import('qrcode');
    const dataUrl = await qr.toDataURL('ITEM-001');
    expect(dataUrl.startsWith('data:image/png')).toBe(true);
  });

  it('@zxing/browser (scan QR codes with the camera) loads', async () => {
    const zxing = await import('@zxing/browser');
    expect(typeof zxing.BrowserQRCodeReader).toBe('function');
  });

  it('chart.js (reports and analytics) loads', async () => {
    const chart = await import('chart.js');
    expect(typeof chart.Chart).toBe('function');
  });

  it('signature_pad (e-signature on contracts) loads', async () => {
    const pad = await import('signature_pad');
    expect(typeof pad.default).toBe('function');
  });

  it('jspdf (PDF export of contracts and reports) loads', async () => {
    const pdf = await import('jspdf');
    expect(typeof pdf.jsPDF).toBe('function');
  });
});
