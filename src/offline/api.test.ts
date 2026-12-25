import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ImportReport, LPGStation, SourceReport } from '../types.ts';
import { type ApiRequest, createApi, type Device } from './api.ts';
import { COMMUNITY_URL, DELEK_URL, parseCommunity, parseDelek, SourceChanged } from './sources.ts';

const DELEK = `<p>עודכן בתאריך : 02/12/2026</p><div>גפ&quot;מ אוטומטיבי</div></td><td><div>₪4.36 <span>לליטר</span>`;

function sheet(rows: unknown[][]): string {
  const labels = [
    'gc', '-', 'שם התחנה', 'מחיר ', 'מעודכן לתאריך', 'coords (Latitude,Longitude)', 'מחיר משוער', 'האם יש גז?',
    'תאריך ושעת דיווח', 'שעות א-ה', 'שעות שישי וערב חג', 'שעות שבת וחג',
  ];
  const table = { cols: labels.map((label) => ({ label })), rows: rows.map((r) => ({ c: r.map((v) => (v === null ? null : { v })) })) };
  return `/*O_o*/\ngoogle.visualization.Query.setResponse(${JSON.stringify({ table })});`;
}
const row = (city: string, lat: number, date = 'Date(2026,11,9)') => [
  'צפון', city, 'פז', 4.5, date, `${lat}, 35.01`, 4.6, 'X', 'Date(2026,11,20,4,5,6)', '06-22', null, 'סגור',
];
const many = Array.from({ length: 20 }, (_, i) => row(`עיר ${i}`, 30 + i / 10));

function setup(pages: Record<string, string> = {}, bundled: object[] = [
  { name: 'Delek A', brand: 'Delek', lat: 32.5, lng: 34.9, station_number: 7, location_verified: true },
  { name: 'Paz B', brand: 'Paz', lat: 29.55, lng: 34.95, station_number: 8, location_verified: true },
]) {
  const state = { saved: null as string | null, requests: 0, time: new Date(2026, 11, 25, 12) };
  const device: Device = {
    read: async () => state.saved,
    write: async (value) => void (state.saved = value),
    bundled: async () => bundled,
    registry: async () => [],
    page: async (url) => {
      state.requests++;
      if (!(url in pages)) throw new Error('offline');
      return pages[url];
    },
    now: () => state.time,
  };
  const api = createApi(device);
  const call = <T>(method: ApiRequest['method'], path: string, body?: unknown, query: Record<string, string> = {}) =>
    api({ method, path, body, query: (name) => query[name] ?? null }) as Promise<T>;
  return { state, call, list: () => call<LPGStation[]>('GET', '/stations'), again: () => createApi(device) };
}

test('Delek page, and a changed page is an error', () => {
  assert.deepEqual(parseDelek(DELEK), { brand: 'Delek', kind: 'list', price: 4.36, eilat: null, date: '2026-12-02' });
  for (const page of ['<html>new design</html>', DELEK.replace('4.36', '436')]) assert.throws(() => parseDelek(page), SourceChanged);
});

test('community sheet: legend skipped, future price dropped', () => {
  const items = parseCommunity(sheet([...many, [null, 'ממוצע', '₪4.48'], row('x', 32, 'Date(2999,0,1)')]), '2026-12-25');
  assert.equal(items.length, 21);
  assert.equal(items[0].station.name, 'פז, עיר 0');
  assert.deepEqual(items[0].prices, [
    { kind: 'pump', price: 4.5, date: '2026-12-09' }, { kind: 'estimate', price: 4.6, date: '2026-12-25' },
  ]);
  assert.deepEqual(items[0].details, { gas_available: false, gas_date: '2026-12-20', hours_week: '06-22', hours_saturday: 'סגור' });
  assert.deepEqual(items[20].prices.map((p) => p.kind), ['estimate']);
  assert.throws(() => parseCommunity(sheet([many[0]]), '2026-12-25'), SourceChanged);
});

test('the first start shows the built-in list, and changes survive a restart', async () => {
  const { call, list, again } = setup();
  assert.equal((await list()).length, 2);
  await call('PUT', `/stations/${encodeURIComponent('Paz B')}`, { ...(await list())[1], name: 'Paz C', comment: 'note' });
  await call('DELETE', `/stations/${encodeURIComponent('Delek A')}`);
  const stations = (await again()({ method: 'GET', path: '/stations' })) as LPGStation[];
  assert.deepEqual(stations.map((s) => [s.name, s.comment]), [['Paz C', 'note']]);
});

test('a taken name and a wrong station are refused', async () => {
  const { call, list } = setup();
  const [first] = await list();
  await assert.rejects(call('POST', '/stations', first), { status: 409 });
  await assert.rejects(call('PUT', '/stations/Delek%20A', { ...first, name: 'Paz B' }), { status: 409 });
  await assert.rejects(call('POST', '/stations', { ...first, name: 'X', lat: 51 }), { status: 422 });
  await assert.rejects(call('DELETE', '/stations/none'), { status: 404 });
  assert.equal((await list()).length, 2);
});

test('refresh: both sources, one request for many taps, a note saved meanwhile stays', async () => {
  const { state, call, list } = setup({ [COMMUNITY_URL]: sheet(many), [DELEK_URL]: DELEK });
  const [first] = await list();
  const running = call<SourceReport[]>('POST', '/prices/refresh');
  await assert.rejects(call('POST', '/prices/refresh'), { status: 409 });
  await call('PUT', '/stations/Delek%20A', { ...first, comment: 'note' });
  const reports = await running;
  assert.deepEqual(reports.map((r) => [r.source, r.ok, r.prices, r.stations_added, r.newest]), [
    ['community', true, 20, 20, '09.12.2026'], ['delek', true, 1, 0, '02.12.2026'],
  ]);
  const stations = await list();
  assert.equal(stations.length, 22);
  assert.equal(stations[0].comment, 'note');
  assert.deepEqual(stations[0].prices?.map((p) => [p.source, p.price, p.date]), [['delek', 4.36, '02.12.2026']]);
  await call('POST', '/prices/refresh');
  assert.equal(state.requests, 2);
  state.time = new Date(2026, 11, 26, 12);
  const later = await call<SourceReport[]>('POST', '/prices/refresh');
  assert.equal(later[0].stations_added, 0);
  assert.equal((await list())[5].prices?.length, 2);
});

test('refresh without a connection changes nothing', async () => {
  const { state, call, list } = setup();
  await list();
  const before = state.saved;
  const reports = await call<SourceReport[]>('POST', '/prices/refresh');
  assert.deepEqual(reports.map((r) => r.error), ['unreachable', 'unreachable']);
  assert.equal(state.saved, before);
});

test('typed chain price: Eilat has its own, an older one does not replace a newer', async () => {
  const { call, list } = setup();
  const entry = { source: 'paz', price: 4.53, eilat: null, date: '2026-12-01' };
  assert.equal((await call<SourceReport>('POST', '/prices/chain', entry)).prices, 0);
  assert.equal((await call<SourceReport>('POST', '/prices/chain', { ...entry, eilat: 3.9 })).prices, 1);
  await call('POST', '/prices/chain', { ...entry, eilat: 3.5, date: '2026-11-01' });
  assert.deepEqual((await list())[1].prices?.map((p) => p.price), [3.9]);
  await assert.rejects(async () => call('POST', '/prices/chain', { ...entry, date: '2999-01-01' }), { status: 422 });
});

test('import: a check changes nothing, applying adds', async () => {
  const { call, list } = setup();
  const file = new TextEncoder().encode('34.8,32.1,Sonol X,\n').buffer;
  const check = await call<ImportReport>('POST', '/stations/import', file, { filename: 'a.csv', dry_run: 'true' });
  assert.deepEqual([check.dry_run, check.added], [true, ['Sonol X']]);
  assert.equal((await list()).length, 2);
  await call('POST', '/stations/import', file, { filename: 'a.csv', dry_run: 'false' });
  assert.equal((await list()).length, 3);
  await assert.rejects(call('POST', '/stations/import', file, { filename: 'a.txt' }), { status: 422, detail: 'unsupported_file' });
});
