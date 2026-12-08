# Change request

- **From:** `eyad`
- **To (owner of the file):** `wadea`
- **Files you need changed:** `src/environments/environment.ts` (and `.firebaserc`)
- **What and why:** I created the Firebase project `smart-event-platform` (Spark plan) and registered the web app. Login and Register (pages #36 and #37, branch `eyad/auth-foundation`) need the real config. The Firebase web config is public by design (no secret in it).
- **Exact change wanted:** in `src/environments/environment.ts` replace the `firebase` block with:

```ts
firebase: {
  apiKey: 'AIzaSyCAgtuVGJNoJd0x8AI6NhXS3gYZw1tC-CM',
  authDomain: 'smart-event-platform-17738.firebaseapp.com',
  projectId: 'smart-event-platform-17738',
  appId: '1:958081029129:web:52d5f62a2612a96cd614d8',
  databaseURL: 'https://REPLACE_ME',   // Eyad sends this when the Realtime Database is created
},
```

  Also put the project id in `.firebaserc`: `"default": "smart-event-platform-17738"`.
  Please also set the MockAPI base URL (`mockApiUrl`) and create the MockAPI resources **`users`** and **`companies`** (shapes: `mock-data/users.json` and `mock-data/companies.json`). Login and Register read and write both.
- **Also needed from you:** Eyad adds your Google account as **Owner** of the Firebase project (Project settings > Users and permissions). Send Eyad your Google email.
- **Heads-up:** the production build is now 554 kB, which passes the 500 kB warning budget in `angular.json` (the error limit is 1 MB). Cause: `AuthService` now uses `FirebaseService` (it pulls in `firebase/database`) and Google popup login. Your call: raise the warning budget, or I can lazy-load later.
- **Blocking?** yes, for trying login in the browser. Meanwhile the pages and the tests work with mocks.
- **Status:** open
