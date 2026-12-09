import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { environment } from '@env/environment';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// While you develop (`npm start`), e-mails go to the local mail server (scripts/mail-server.mjs) through the dev proxy.
// A real address in environment.ts is never replaced. This is not in environment.ts, so the e-mail tests keep their default.
if (isDevMode() && environment.emailApiUrl.includes('REPLACE_ME')) {
  environment.emailApiUrl = '/api/email';
}

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
