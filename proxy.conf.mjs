// OWNER: Wadea (wadea) — used by `npm start` only. The website calls /api/ai; this proxy adds the secret key and
// forwards the call to NVIDIA. The key comes from the local .env file, so it is never in the code or in the browser.
// (On the real site a server function does this same job — a key in Angular code would be public.)
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

const apiKey = process.env.NVIDIA_API_KEY;
if (!apiKey) {
  console.warn('⚠ NVIDIA_API_KEY is missing: AI answers will fail. Copy .env.example to .env and paste the key.');
}

export default {
  '/api/ai': {
    target: 'https://integrate.api.nvidia.com',
    changeOrigin: true,
    secure: true,
    pathRewrite: { '^/api/ai': '/v1/chat/completions' },
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
  },
};
