// OWNER: Wadea (wadea) — Firebase foundation. ONE place that creates the Firebase app, so nobody initialises it twice.
// Eyad builds login and passkeys (core/auth) ON TOP of this. Other features never import Firebase.
import { Injectable } from '@angular/core';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { environment } from '@env/environment';

/** The one Firebase app of the project (it is created the first time somebody asks for it). */
export function getFirebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(environment.firebase);
}

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  readonly app = getFirebaseApp();

  /** Firebase Authentication (login). */
  readonly auth: Auth = getAuth(this.app);

  private databaseInstance?: Database;

  /** Realtime Database. It is created only when it is needed for the first time. */
  get database(): Database {
    if (!this.databaseInstance) this.databaseInstance = getDatabase(this.app);
    return this.databaseInstance;
  }
}
