import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { DOMParser } from '@xmldom/xmldom';
import { strToU8, zipSync } from 'fflate';

import { detectBrand, enrich, findDate, parseFile, planMerge, type RegistryRow, type StationFields, toStation } from './importer.ts';

Object.assign(globalThis, { DOMParser });

const json = (name: string) => JSON.parse(readFileSync(new URL(`../../backend/${name}`, import.meta.url), 'utf8'));
const registry: RegistryRow[] = json('fuel_registry.json');

const GPX = `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1">
<wpt lat="31.25323" lon="34.76994"><name>פז בדיקה</name><desc>LPG: 4.22 ILS (02.12.2026)</desc></wpt>
<wpt lat="51.0" lon="0.1"><name>London</name></wpt>
<wpt lat="32.0" lon="34.8"><name>מיקה - Temporarily out of order - 11.12.2026</name></wpt></gpx>`;

const station = (more: Partial<StationFields> = {}): StationFields => ({
  name: 'A', brand: 'Paz', lat: 32, lng: 34.8, location_verified: true, ...more,
});
const parse = (name: string, text: string) => parseFile(name, strToU8(text));

test('GPX: price, date, status and foreign points', () => {
  const { stations, skipped } = parse('x.gpx', GPX);
  assert.equal(skipped, 1);
  assert.deepEqual([stations[0].brand, stations[0].price_ils, stations[0].last_updated], ['Paz', 4.22, '02.12.2026']);
  assert.deepEqual([stations[1].name, stations[1].status], ['מיקה', 'Temporarily out of order']);
});

test('ZIP with KML and Garmin CSV', () => {
  const kml = `<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>All</name><Placemark><name>Ten X</name>
    <Point><coordinates>34.8,32.1,0</coordinates></Point></Placemark></Document></kml>`;
  const zip = zipSync({ 'instructions.txt': strToU8('hi'), 'a.kml': strToU8(kml) });
  const [first] = parseFile('a.zip', zip).stations;
  assert.deepEqual([first.name, first.lat, first.lng, first.brand], ['Ten X', 32.1, 34.8, 'Ten']);
  const [second] = parse('a.csv', 'לא,34.8\n34.8,32.1,"Sonol, X",note\n').stations;
  assert.deepEqual([second.name, second.lat, second.brand], ['Sonol, X', 32.1, 'Sonol']);
});

test('CSV with a header and the old Hebrew encoding', () => {
  const [item] = parse('a.csv', 'name,latitude,longitude,price_ils\n"Say ""hi""",32.1,34.8,4.5\n').stations;
  assert.deepEqual([item.name, item.price_ils], ['Say "hi"', 4.5]);
  // "פז" in windows-1255
  const old = new Uint8Array([...strToU8('34.8,32.1,'), 0xf4, 0xe6]);
  assert.equal(parseFile('a.csv', old).stations[0].brand, 'Paz');
});

test('bad files get a stable code', () => {
  for (const [name, data, code] of [
    ['a.txt', 'x', 'unsupported_file'],
    ['a.gpx', '<gpx', 'broken_file'],
    ['a.gpx', '<gpx/>', 'no_stations'],
    ['a.gpx', '<!DOCTYPE a [<!ENTITY b "c">]><gpx>&b;</gpx>', 'broken_file'],
    ['a.json', '{}', 'unsupported_file'],
    ['a.json', '{', 'broken_file'],
  ]) {
    assert.throws(() => parse(name, data), { message: code }, `${name} ${data}`);
  }
});

test('brand needs a whole word', () => {
  assert.equal(detectBrand('Kitten'), 'Private');
  assert.equal(detectBrand('Dor Alon Bel'), 'Dor Alon');
  assert.equal(detectBrand('פזורה'), 'Private');
});

test('impossible dates are refused', () => {
  assert.equal(findDate('31.02.2026'), null);
  assert.equal(findDate('on 2026-12-01'), '2026-12-01');
});

test('older price never replaces newer', () => {
  const old = station({ price_ils: 4, last_updated: '01.12.2026' });
  assert.equal(planMerge([old], [station({ price_ils: 3, last_updated: '01.01.2026' })]).updates.size, 0);
  assert.equal(planMerge([old], [station({ price_ils: 3 })]).updates.size, 0);
  const { updates } = planMerge([{ ...old, status: 'x' }], [station({ price_ils: 5, last_updated: '02.12.2026' })]);
  assert.deepEqual(updates.get('A'), { price_ils: 5, last_updated: '02.12.2026', status: null });
});

test('approximate station moves but exact does not', () => {
  const fresh = station({ name: 'B', lat: 32.01, address: 'New' });
  const moved = planMerge([station({ location_verified: false, address: 'Old' })], [fresh]);
  assert.equal(moved.added.length, 0);
  assert.equal(moved.updates.get('A')?.lat, 32.01);
  assert.equal(moved.updates.get('A')?.address, 'New');
  const kept = planMerge([station()], [fresh]);
  assert.deepEqual([kept.added.map((s) => s.name), kept.updates.size], [['B'], 0]);
});

test('names are unique', () => {
  const far = ['א', 'ב', 'ב'].map((city_he, i) => station({ name: 'דלק', brand: 'Delek', lat: 30 + i, city_he }));
  assert.deepEqual(planMerge([], far).added.map((s) => s.name), ['דלק', 'דלק, ב', 'דלק, ב (2)']);
});

test('register fills the city', () => {
  const filled = enrich(parse('x.gpx', GPX).stations[0], registry);
  assert.deepEqual([filled.station_number, filled.city_he], [1644, 'באר שבע']);
  const other = enrich(station({ brand: 'Bel', lat: 31.2545, lng: 34.7715 }), registry);
  assert.deepEqual([other.city_he, other.brand, other.station_number], ['באר שבע', 'Bel', undefined]);
});

test('every built-in station is valid, and loading twice changes nothing', () => {
  const rows: Record<string, unknown>[] = json('stations.json');
  const stations = rows.map(toStation).filter((s) => s !== null);
  assert.equal(stations.length, rows.length);
  const { added, updates } = planMerge(stations, structuredClone(stations));
  assert.deepEqual([added.length, updates.size], [0, 0]);
});
