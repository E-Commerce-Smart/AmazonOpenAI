// OWNER: Wadea (wadea). Fill the REPLACE_ME values once; everyone then pulls them.
// Firebase web config is public by design. NEVER put AI provider keys or any secret in this file.
export const environment = {
  // Firebase project settings (Firebase console -> Project settings -> Your apps -> Web app)
  firebase: {
    apiKey: 'REPLACE_ME',
    authDomain: 'REPLACE_ME.firebaseapp.com',
    projectId: 'REPLACE_ME',
    appId: 'REPLACE_ME',
    // Realtime Database address (Firebase console -> Build -> Realtime Database). It stores fingerprint / Face ID passkeys.
    databaseURL: 'https://REPLACE_ME-default-rtdb.firebaseio.com',
  },

  // Base URL of our MockAPI project, e.g. https://64abc123.mockapi.io/api/v1
  // (one MockAPI resource per file in mock-data/ — the free plan has very few resources)
  mockApiUrl: 'https://REPLACE_ME.mockapi.io/api/v1',

  // URL of the server-side email function (Alaa's `functions/`). The SMTP password lives ONLY on that server.
  emailApiUrl: 'https://REPLACE_ME/sendEmail',
};
