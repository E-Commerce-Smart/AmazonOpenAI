import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { mergeApplicationConfig } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { localMockApi } from './app/development/local-mock-api';

const developmentConfig = mergeApplicationConfig(appConfig, {
  providers: [provideHttpClient(withInterceptors([localMockApi]))],
});

bootstrapApplication(App, developmentConfig).catch(error => console.error(error));
