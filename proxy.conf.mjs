// OWNER: Wadea (wadea) — used by `npm start` only. The website calls /api/ai and /api/email; this file forwards them.
//  - /api/ai    : the proxy adds the secret AI key and forwards the call to NVIDIA.
//  - /api/image : the same for pictures (NVIDIA image model flux-3-image-klein).
//  - /api/email : forwards to the local mail server (scripts/mail-server.mjs, started below) which sends the e-mail through SMTP.
// (Each address must NOT start with another one: /api/ai would also catch /api/ai-image.)
// The keys and passwords come from the local .env file, so they are never in the code or in the browser.
// (On a real site a server function must do this same job — a key in Angular code would be public.)
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

const apiKey = process.env.NVIDIA_API_KEY;
if (!apiKey) {
  console.warn('⚠ NVIDIA_API_KEY is missing: AI answers will fail. Copy .env.example to .env and paste the key.');
}

// The picture model that is really called. It is also sent back in the header x-upstream-model, so the test page
// (public/ai-test.html) shows which model answered. Keep it equal to NVIDIA_IMAGE_MODEL in src/app/core/ai/nvidia-image.ts.
const IMAGE_MODEL = 'flux-3-image-klein';
console.log(`AI proxy: pictures are made by black-forest-labs/${IMAGE_MODEL}`);

// The mail server is a separate small process. It stops when `npm start` stops.
const MAIL_SERVER_PORT = Number(process.env.MAIL_SERVER_PORT ?? 3001);
const mailServer = spawn(process.execPath, ['scripts/mail-server.mjs'], { stdio: 'inherit' });
process.on('exit', () => mailServer.kill());

export default {
  '/api/ai': {
    target: 'https://integrate.api.nvidia.com',
    changeOrigin: true,
    secure: true,
    pathRewrite: { '^/api/ai': '/v1/chat/completions' },
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
  },
  '/api/image': {
    target: 'https://ai.api.nvidia.com',
    changeOrigin: true,
    secure: true,
    pathRewrite: { '^/api/image': `/v1/genai/black-forest-labs/${IMAGE_MODEL}` },
    headers: apiKey ? { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' } : {},
    configure: (proxy) => {
      proxy.on('proxyRes', (response) => {
        response.headers['x-upstream-model'] = `black-forest-labs/${IMAGE_MODEL}`;
      });
    },
  },
  '/api/email': {
    target: `http://127.0.0.1:${MAIL_SERVER_PORT}`,
    pathRewrite: { '^/api/email': '/' },
  },
};
