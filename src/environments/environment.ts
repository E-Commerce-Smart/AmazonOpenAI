// OWNER: Wadea (wadea). Fill the REPLACE_ME values once; everyone then pulls them.
// Firebase web config is public by design. NEVER put AI provider keys or any secret in this file.
export const environment = {
  // Firebase project settings (Firebase console -> Project settings -> Your apps -> Web app)
  firebase: {
    apiKey: 'AIzaSyDJZEW2kRWhr3odyvDO2ECVrcinI9-TXmo',
    authDomain: 'openai-68166.firebaseapp.com',
    projectId: 'openai-68166',
    appId: '1:580013646401:web:74d0bc040ad50912ca9cc0',
    // Realtime Database address (Firebase console -> Build -> Realtime Database).
    // It stores ONLY the fingerprint / Face ID passkeys (passkeys/<uid>/...). All other data is in MockAPI (below).
    databaseURL: 'https://openai-68166-default-rtdb.europe-west1.firebasedatabase.app',
  },

  // MockAPI project that stores ALL our data: one resource per collection, e.g. <mockApiUrl>/products.
  // Public by design (anyone with the address can read and write), so never store secrets in it.
  mockApiUrl: 'https://6b1c2d4d11ecea21e8b7fd32.mockapi.io',

  // Which AI answers: 'nvidia' = the real model through aiApiUrl, 'mock' = demo answers without any network.
  // The secret key is NOT here: the proxy (proxy.conf.mjs, reads .env) adds it. NEVER put an AI key in this file.
  aiProvider: 'nvidia' as 'mock' | 'nvidia',
  aiApiUrl: '/api/ai',
  // Pictures (the product image enhancer): the proxy adds the same key and forwards to NVIDIA's image model.
  aiImageApiUrl: '/api/image',

  // URL of the server-side email function (Alaa's `functions/`). The SMTP password lives ONLY on that server.
  emailApiUrl: 'https://REPLACE_ME/sendEmail',

  // Card payment with Stripe in TEST mode (Eyad's `core/stripe`). While it says REPLACE_ME the mock payment is used.
  // After Eyad deploys the functions, put the real address of `createCheckoutSession` here. The secret key is NEVER here.
  stripeCheckoutApiUrl: 'https://REPLACE_ME/createCheckoutSession',
};
