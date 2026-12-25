import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LPGStation } from '../types.ts';
import { distanceKm, formatDate, hasFreshPrice, matchesQuery, parseDate, savedCopyDate, shownPrice, sortStations } from './station-utils.ts';

const now = new Date(2026, 11, 25);
const station = (name: string, more: Partial<LPGStation> = {}): LPGStation => ({
  name, brand: 'Paz', city_he: name, lat: 32, lng: 34.8, ...more,
});

test('distance Tel Aviv to Haifa', () => {
  const km = distanceKm({ lat: 32.0853, lng: 34.7818 }, { lat: 32.794, lng: 34.9896 });
  assert.ok(km > 80 && km < 83);
});

test('dates survive a round trip and garbage is rejected', () => {
  assert.equal(formatDate(parseDate('01.12.2026')!), '01.12.2026');
  assert.equal(parseDate('soon'), null);
});

test('a price without a date is not fresh', () => {
  assert.equal(hasFreshPrice(station('a', { price_ils: 4 }), now), false);
  assert.equal(hasFreshPrice(station('a', { price_ils: 4, last_updated: '01.12.2026' }), now), true);
  assert.equal(hasFreshPrice(station('a', { price_ils: 4, last_updated: '01.01.2026' }), now), false);
});

test('search ignores Hebrew quote marks and word order', () => {
  assert.ok(matchesQuery(station("גז ג'ת"), 'ג׳ת'));
  assert.ok(matchesQuery(station('Paz Dimona'), 'dimona paz'));
  assert.ok(!matchesQuery(station('Paz Dimona'), 'eilat'));
});

test('fresh prices come before cheaper old ones, unknown prices last', () => {
  const list = [
    station('none'),
    station('old', { price_ils: 2, last_updated: '01.01.2025' }),
    station('fresh', { price_ils: 5, last_updated: '20.12.2026' }),
  ];
  assert.deepEqual(sortStations(list, 'price', null, now).map((s) => s.name), ['fresh', 'old', 'none']);
});

test('nearest first', () => {
  const list = [station('far', { lat: 33 }), station('close', { lat: 32.1 })];
  assert.equal(sortStations(list, 'near', { lat: 32, lng: 34.8 }, now)[0].name, 'close');
});

test('only an old reply counts as a saved copy', () => {
  assert.equal(savedCopyDate(new Date(now.getTime() - 60_000).toUTCString(), now), null);
  assert.equal(savedCopyDate(null, now), null);
  const old = new Date(now.getTime() - 3_600_000);
  assert.equal(savedCopyDate(old.toUTCString(), now)?.getTime(), old.getTime());
});

test('chain price fills in for an old one, never for a fresh one', () => {
  const old = { price_ils: 3, last_updated: '01.01.2026', station_number: 1 };
  assert.deepEqual([shownPrice(station('a', old), now)?.kind, shownPrice(station('a', old), now)?.value], ['list', 4.53]);
  assert.equal(shownPrice(station('a', { ...old, last_updated: '20.12.2026' }), now)?.kind, 'station');
  assert.equal(shownPrice(station('a', { ...old, station_number: null }), now)?.kind, 'old');
  assert.equal(shownPrice(station('a', { ...old, brand: 'Ten' }), now)?.kind, 'old');
  assert.equal(shownPrice(station('a', { station_number: 1 }), new Date(2027, 2, 1)), null);
});

test('Eilat has its own price or none', () => {
  const eilat = { lat: 29.57, station_number: 1 };
  assert.equal(shownPrice(station('a', { ...eilat, brand: 'Dor Alon' }), now)?.value, 4.76);
  assert.equal(shownPrice(station('a', eilat), now), null);
});
