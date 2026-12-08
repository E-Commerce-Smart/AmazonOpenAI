// OWNER: Eyad (eyad) — the ONLY place in core/auth that talks to the browser's fingerprint / Face ID (WebAuthn) library.
// AuthService uses this class, so tests can give AuthService a fake one (no real sensor needed).
import { Injectable } from '@angular/core';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/browser';

@Injectable({ providedIn: 'root' })
export class WebAuthnApi {
  /** False on browsers without WebAuthn, and on pages that are not https or localhost. */
  isSupported(): boolean {
    return browserSupportsWebAuthn();
  }

  /** The site name the passkey is bound to. A passkey made on one site never works on another. */
  relyingPartyId(): string {
    return window.location.hostname;
  }

  /** Asks the device to create a new passkey (the person touches the sensor or looks at the camera). */
  createPasskey(options: PublicKeyCredentialCreationOptionsJSON): Promise<RegistrationResponseJSON> {
    return startRegistration({ optionsJSON: options });
  }

  /** Asks the device to check the person with the saved passkey. */
  verifyPasskey(options: PublicKeyCredentialRequestOptionsJSON): Promise<AuthenticationResponseJSON> {
    return startAuthentication({ optionsJSON: options });
  }
}
