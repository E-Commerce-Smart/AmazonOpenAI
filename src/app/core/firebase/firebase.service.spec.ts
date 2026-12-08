import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FirebaseService, RealtimeDbService } from '@core/firebase';

// These tests only check the wiring (no network): the Firebase app is created once and the services can be injected.
describe('FirebaseService', () => {
  it('creates one Firebase app with auth and a lazy database', () => {
    const firebase = TestBed.inject(FirebaseService);
    expect(firebase.app.name).toBe('[DEFAULT]');
    expect(firebase.auth).toBeTruthy();
    expect(firebase.database).toBe(firebase.database); // the same instance every time
  });

  it('gives RealtimeDbService with the data methods the auth code needs', () => {
    const db = TestBed.inject(RealtimeDbService);
    expect(typeof db.read).toBe('function');
    expect(typeof db.write).toBe('function');
    expect(typeof db.update).toBe('function');
    expect(typeof db.remove).toBe('function');
    expect(typeof db.listen).toBe('function');
  });
});
