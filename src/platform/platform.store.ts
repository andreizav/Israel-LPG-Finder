import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { App } from '@capacitor/app';
import { CapacitorHttp } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { from, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { environment } from '../environments/environment';
import { ApiError, createApi } from '../offline/api.ts';
import type { RegistryRow } from '../offline/importer.ts';
import type { Platform } from './platform.type';

const STORAGE_KEY = 'stations';

const api = createApi({
  read: async () => (await Preferences.get({ key: STORAGE_KEY })).value,
  write: (value) => Preferences.set({ key: STORAGE_KEY, value }),
  bundled: async () => (await import('../../backend/stations.json')).default,
  registry: async () => (await import('../../backend/fuel_registry.json')).default as RegistryRow[],
  // A native request: these sites do not allow requests from other pages.
  page: async (url) => {
    const reply = await CapacitorHttp.get({
      url,
      headers: { 'User-Agent': 'israel-lpg-finder/1.0' },
      responseType: 'text',
      connectTimeout: 15_000,
      readTimeout: 20_000,
    });
    if (reply.status !== 200) throw new Error(`HTTP ${reply.status}`);
    return typeof reply.data === 'string' ? reply.data : JSON.stringify(reply.data);
  },
  now: () => new Date(),
});

const localApi: HttpInterceptorFn = (request, next) => {
  const { url, method, body } = request;
  if (!url.startsWith(`${environment.apiUrl}/`)) return next(request);
  const path = url.slice(environment.apiUrl.length);
  return from(api({ method, path, body, query: (name) => request.params.get(name) })).pipe(
    map((reply) => new HttpResponse({ status: 200, url, body: reply })),
    catchError((error) => {
      if (!(error instanceof ApiError)) console.error('Request failed on the device', path, error);
      const [status, detail] = error instanceof ApiError ? [error.status, error.detail] : [500, 'device_error'];
      return throwError(() => new HttpErrorResponse({ status, url, error: { detail } }));
    }),
  );
};

export const platform: Platform = {
  store: true,
  privacyUrl: 'https://github.com/andreizav/Israel-LPG-Finder/blob/main/PRIVACY.md',
  interceptors: [localApi],
  phrases: {
    locateFailed: [
      'המיקום לא זמין. יש להפעיל מיקום ולאשר גישה בהגדרות הטלפון.',
      'Место не определено. Включите геолокацию и разрешите доступ в настройках телефона.',
      'Location is not available. Turn it on and allow access in the phone settings.',
    ],
    source_station: [
      'רשימת האפליקציה או הזנה שלך', 'Список приложения или ваша запись', 'App list or your own entry',
    ],
    report: ['שמירת מחיר', 'Записать цену', 'Save a price'],
    reportHint: [
      'המחיר שראית עכשיו בתחנה, ₪ לליטר. נשמר רק בטלפון הזה.',
      'Цена, которую видите сейчас на станции, ₪ за литр. Сохраняется только на этом телефоне.',
      'The price you see at the station now, ₪ per litre. It stays on this phone only.',
    ],
  },
  start: () => {
    void App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) history.back();
      else void App.minimizeApp();
    });
  },
};
