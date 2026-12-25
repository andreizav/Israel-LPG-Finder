import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { isDevMode, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { AppComponent } from './app.component';
import { routes } from './app.routes';
import { platform } from './platform/platform';

platform.start();

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withHashLocation(), withComponentInputBinding()),
    provideHttpClient(withInterceptors(platform.interceptors)),
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() && !platform.store }),
  ],
}).catch((error) => console.error(error));
