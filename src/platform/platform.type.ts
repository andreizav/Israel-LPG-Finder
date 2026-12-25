import type { HttpInterceptorFn } from '@angular/common/http';

import type { Phrase } from '../services/i18n.service';

/** What differs between the web app and the app from Google Play. */
export interface Platform {
  /** Installed from a store: there is no server, the data lives on the device. */
  store: boolean;
  privacyUrl: string | null;
  interceptors: HttpInterceptorFn[];
  /** Hebrew, Russian, English. */
  phrases: Partial<Record<Phrase, readonly [string, string, string]>>;
  start(): void;
}
