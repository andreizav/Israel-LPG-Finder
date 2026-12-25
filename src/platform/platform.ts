import type { Platform } from './platform.type';

/** The web app. The `store` build takes `platform.store.ts` instead of this file (`angular.json`). */
export const platform: Platform = {
  store: false,
  privacyUrl: null,
  interceptors: [],
  phrases: {},
  start: () => undefined,
};
