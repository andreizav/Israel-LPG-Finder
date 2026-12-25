import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LPGStation, StationPrice } from '../types.ts';
import { allPrices, distanceKm, formatDate, gasReport, lastCheck, matchesQuery, parseDate, savedCopyDate, shownPrice, sortStations } from './station-utils.ts';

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

const price = (kind: StationPrice['kind'], value: number, date: string, source = kind as string): StationPrice => ({
  source, kind, price: value, date,
});

test('a recent price at the pump beats lists and estimates, an old one does not', () => {
  const others = [price('list', 4.5, '01.12.2026'), price('estimate', 4.6, '25.12.2026'), price('max', 5.6, '01.12.2026')];
  const recent = station('a', { prices: [...others, price('pump', 3.7, '10.12.2026')] });
  assert.deepEqual([shownPrice(recent, now)?.price, shownPrice(recent, now)?.check], [3.7, 'differ']);
  const old = station('a', { prices: [...others, price('pump', 3.7, '10.06.2026')] });
  assert.deepEqual([shownPrice(old, now)?.price, shownPrice(old, now)?.check], [4.5, 'agree']);
  assert.deepEqual(allPrices(old, now).map((p) => p.kind), ['list', 'estimate', 'max', 'pump']);
});

test('the newest price at the pump wins whoever reported it', () => {
  const both = station('a', { price_ils: 4, last_updated: '24.12.2026', prices: [price('pump', 5, '20.12.2026')] });
  assert.equal(shownPrice(both, now)?.source, 'station');
});

test('only an old or undated price is shown as not fresh', () => {
  assert.equal(shownPrice(station('a', { price_ils: 4 }), now)?.fresh, false);
  assert.equal(shownPrice(station('a', { price_ils: 4, last_updated: '01.01.2026' }), now)?.fresh, false);
  assert.equal(shownPrice(station('a'), now), null);
});

test('a maximum never confirms a price', () => {
  const s = station('a', { prices: [price('pump', 5.6, '20.12.2026'), price('max', 5.6, '01.12.2026')] });
  assert.equal(shownPrice(s, now)?.check, null);
});

test('a source does not confirm itself', () => {
  const prices = [price('pump', 5, '20.12.2026', 'community'), price('estimate', 5, '25.12.2026', 'community')];
  assert.equal(shownPrice(station('a', { prices }), now)?.check, null);
});

test('gas reports expire and the last check is found', () => {
  assert.deepEqual(gasReport(station('a', { gas_available: false, gas_date: '2026-12-20' }), now), {
    available: false, date: '20.12.2026',
  });
  assert.equal(gasReport(station('a', { gas_available: true, gas_date: '2026-11-20' }), now), null);
  const checked = { ...price('estimate', 4, '01.12.2026', 'community'), checked_at: '2026-12-25T10:00:00Z' };
  assert.equal(lastCheck([station('a'), station('b', { prices: [checked] })])?.toISOString(), '2026-12-25T10:00:00.000Z');
});
