// GENERATED from team/entities/users.json — DO NOT EDIT BY HAND.
// Owner: Eyad (eyad). To change this shape: edit the JSON, then run `npm run gen`.

/** User profile — App profile for every Firebase account. Firebase only stores the login; role, status and companyId live HERE (looked up by uid). */
export interface User {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  uid: string; // Firebase Auth uid
  email: string;
  displayName: string;
  phone?: string;
  avatarUrl?: string;
  role: 'customer' | 'company' | 'provider' | 'admin';
  status: 'pending' | 'active' | 'suspended' | 'rejected'; // pending until admin approves company/provider
  companyId?: string; // only for role company/provider
  preferences: {
    language: 'en' | 'ar';
    currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  };
  biometric: {
    passkeyEnabled: boolean;
    faceEnabled: boolean;
  };
  lastLoginAt?: string;
}

/** Payload for creating a User (id and timestamps are added for you). */
export type NewUser = Omit<User, 'id' | 'createdAt' | 'updatedAt'>;
