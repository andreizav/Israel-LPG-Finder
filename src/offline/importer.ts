/**
 * The merge and import rules of `backend/importer.py` for the store app, which has no server.
 * Change both together; the tests of the two sides use the same cases.
 */
import { strFromU8, unzipSync } from 'fflate';

import { distanceKm } from '../shared/station-utils.ts';
import type { LPGStation } from '../types.ts';

export type StationFields = Omit<LPGStation, 'prices' | 'hours_week' | 'hours_friday' | 'hours_saturday' | 'gas_available' | 'gas_date'>;

export interface RegistryRow {
  number: number;
  brand: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string | null;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 20 * 1024 * 1024;
const MAX_STATIONS = 5000;
const SUPPORTED = ['.gpx', '.kml', '.csv', '.json'];

const SAME_PLACE_KM = 0.3;
/** With `sameSpot` the brand may differ this close: lists disagree about owners. */
const SAME_SPOT_KM = 0.05;
/** A station whose point is approximate may be this far from its real place, if the brand agrees. */
const APPROXIMATE_KM = 3;
const REGISTRY_KM = 0.2;
/** The nearest registered station of any brand still tells the town. */
const TOWN_KM = 2;

const UNKNOWN_BRAND = 'Private';
const BRANDS = (
  [
    ['Dor Alon', ['dor alon', 'alonit', 'דור אלון', 'דור-אלון', 'אלונית']],
    ['Sonol', ['sonol', 'סונול']],
    ['Mika', ['mika', 'מיקה']],
    ['Tapuz', ['tapuz', 'תפוז']],
    ['Yaad', ['yaad', 'יעד']],
    ['Delek', ['delek', 'דלק']],
    ['Paz', ['paz', 'yellow', 'פז', 'ילו']],
    ['Ten', ['ten', 'טן']],
    ['Pai', ['pai', 'פאי']],
    ['Bel', ['bel', 'בל']],
  ] as const
).map(([brand, words]) => [brand, new RegExp(`(?<![\\p{L}\\p{N}_])(?:${words.join('|')})(?![\\p{L}\\p{N}_])`, 'u')] as const);

const DATE_RE = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b|\b(\d{4})-(\d{2})-(\d{2})\b/;
const PRICE_RE =
  /(?:(?:ILS|NIS|₪)\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,3})?))|(?:(\d{1,2}(?:[.,]\d{1,3})?)\s*(?:ILS|NIS|₪))|(?:(?:price|LPG)\s*[:=]\s*(\d{1,2}[.,]\d{1,3}))/i;
const OUT_OF_ORDER_RE = /\s*-?\s*(temporarily out of order)(?:\s*-\s*[\d.]+)?\s*/gi;

/** The message is a stable code that the interface translates. */
export class ImportFileError extends Error {}

export function detectBrand(text: string): string {
  const low = text.toLowerCase();
  return BRANDS.find(([, words]) => words.test(low))?.[0] ?? UNKNOWN_BRAND;
}

export function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? date.toISOString().slice(0, 10) : null;
}

/** The first date in a text, as YYYY-MM-DD: such dates compare as strings. */
export function findDate(text: string | null | undefined): string | null {
  const m = DATE_RE.exec(text ?? '');
  if (!m) return null;
  return m[3] ? isoDate(+m[3], +m[2], +m[1]) : isoDate(+m[4], +m[5], +m[6]);
}

/** YYYY-MM-DD to DD.MM.YYYY. */
export const dotted = (iso: string): string => iso.split('-').reverse().join('.');

class Invalid extends Error {}

function text(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || value.trim().length > max) throw new Invalid();
  return value.trim();
}

function number(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const result = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(result)) throw new Invalid();
  return result;
}

function flag(value: unknown): boolean | null {
  if (value === null || value === undefined) return null;
  const low = String(value).toLowerCase();
  if (['true', '1', 'yes'].includes(low)) return true;
  if (['false', '0', 'no'].includes(low)) return false;
  throw new Invalid();
}

/** Checks one station; `null` when it cannot be used. Unknown fields are dropped. */
export function toStation(raw: Record<string, unknown>): StationFields | null {
  try {
    const name = text(raw['name'], 200);
    const brand = text(raw['brand'], 200);
    const lat = number(raw['lat']);
    const lng = number(raw['lng']);
    const price = number(raw['price_ils']);
    const updated = text(raw['last_updated'], 300) || null;
    const stationNumber = number(raw['station_number']);
    // Israel with a margin.
    if (!name || !brand || lat === null || lng === null || lat < 29 || lat > 34 || lng < 33.9 || lng > 36.5) return null;
    if (price !== null && (price <= 0 || price > 30)) return null;
    if (updated && !(/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(updated) && findDate(updated))) return null;
    if (stationNumber !== null && !Number.isInteger(stationNumber)) return null;
    return {
      name,
      name_he: text(raw['name_he'], 300),
      city_he: text(raw['city_he'], 300) ?? '',
      city_en: text(raw['city_en'], 300) ?? '',
      address: text(raw['address'], 300) ?? '',
      brand,
      price_ils: price,
      last_updated: updated,
      status: text(raw['status'], 300),
      on_highway: flag(raw['on_highway']) ?? false,
      source_refs: text(raw['source_refs'], 300),
      lat,
      lng,
      comment: text(raw['comment'], 2000),
      phone: text(raw['phone'], 300),
      station_number: stationNumber,
      location_verified: flag(raw['location_verified']),
    };
  } catch (error) {
    if (error instanceof Invalid) return null;
    throw error;
  }
}

type Raw = Record<string, unknown>;

const FIELDS = [
  'name', 'name_he', 'city_he', 'city_en', 'address', 'brand', 'price_ils', 'last_updated', 'status', 'on_highway',
  'source_refs', 'lat', 'lng', 'comment', 'phone', 'station_number', 'location_verified',
];

function rawStation(title: string, lat: unknown, lng: unknown, notes = ''): Raw {
  const clean = title.replace(/\s+/g, ' ').trim();
  const name = clean.replace(OUT_OF_ORDER_RE, ' ').replace(/^[ -]+|[ -]+$/g, '');
  const broken = clean.search(OUT_OF_ORDER_RE) >= 0;
  const match = PRICE_RE.exec(`${broken ? name : clean}\n${notes}`);
  const price = match ? Number((match[1] ?? match[2] ?? match[3]).replace(',', '.')) : null;
  const updated = price ? findDate(notes) : null;
  return {
    name: broken ? name : clean,
    brand: detectBrand(clean),
    lat,
    lng,
    status: broken ? 'Temporarily out of order' : null,
    price_ils: price,
    last_updated: updated && dotted(updated),
    location_verified: true,
    source_refs: 'import',
  };
}

function readXml(source: string): Raw[] {
  // Entities can blow a small file up to gigabytes, and no station list needs them.
  if (/<!ENTITY/i.test(source)) throw new ImportFileError('broken_file');
  const xml = new DOMParser().parseFromString(source, 'text/xml');
  if (!xml.documentElement || xml.getElementsByTagName('parsererror').length) throw new ImportFileError('broken_file');
  const local = (node: Element) => (node.localName || node.nodeName).toLowerCase();
  const all = (node: Element | Document) => Array.from(node.getElementsByTagName('*'));
  const inner = (node: Element, ...names: string[]) =>
    all(node).filter((c) => names.includes(local(c)) && c.textContent).map((c) => c.textContent!.trim()).join('\n');
  const found: Raw[] = [];
  for (const node of all(xml)) {
    if (local(node) === 'wpt') {
      found.push(rawStation(inner(node, 'name'), node.getAttribute('lat'), node.getAttribute('lon'), inner(node, 'desc', 'cmt')));
    } else if (local(node) === 'placemark') {
      const point = inner(node, 'coordinates').split(',');
      if (point.length < 2) continue;
      const title = all(node).find((c) => c.parentNode === node && local(c) === 'name')?.textContent ?? '';
      found.push(rawStation(title, point[1].trim(), point[0].trim(), inner(node, 'description', 'address')));
    }
  }
  return found;
}

function csvRows(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += c;
  }
  rows.push([...row, cell]);
  return rows.filter((r) => r.some((value) => value.trim()));
}

function readCsv(source: string): Raw[] {
  const rows = csvRows(source);
  if (!rows.length) return [];
  const header = rows[0].map((c) => c.trim().toLowerCase());
  const lat = header.findIndex((c) => c === 'lat' || c === 'latitude');
  const lng = header.findIndex((c) => ['lng', 'lon', 'longitude'].includes(c));
  // Garmin POI Loader: longitude, latitude, name, notes; no header.
  if (lat < 0 || lng < 0) {
    return rows.filter((r) => r.length >= 3).map((r) => rawStation(r[2], r[1], r[0], r.slice(2).join(' ')));
  }
  const named = header.indexOf('name');
  const name = named >= 0 ? named : Math.max(0, header.findIndex((_, i) => i !== lat && i !== lng));
  return rows.slice(1).filter((r) => r.length > Math.max(lat, lng, name)).map((r) => {
    const item = rawStation(r[name], r[lat], r[lng], r.join(' '));
    header.forEach((c, i) => {
      if (FIELDS.includes(c) && r[i]?.trim()) item[c] = r[i].trim();
    });
    return item;
  });
}

function readJson(source: string): Raw[] {
  const data = JSON.parse(source);
  if (Array.isArray(data)) return data.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
  if (data?.type !== 'FeatureCollection') throw new ImportFileError('unsupported_file');
  return (data.features ?? []).map((feature: { properties?: Raw; geometry?: { coordinates?: unknown[] } }) => {
    const props = feature.properties ?? {};
    const [lng, lat] = feature.geometry?.coordinates ?? [];
    const item = rawStation(String(props['name'] || props['name_he'] || ''), lat, lng);
    for (const key of FIELDS) if (props[key] !== undefined && props[key] !== null) item[key] = props[key];
    return item;
  });
}

const suffixOf = (name: string) => /\.[^./]+$/.exec(name.toLowerCase())?.[0] ?? '';

function unzip(data: Uint8Array): [string, Uint8Array] {
  const names: string[] = [];
  unzipSync(data, { filter: (file) => (names.push(file.name), false) });
  const usable = names.filter((name) => !name.startsWith('__MACOSX'));
  const chosen = SUPPORTED.flatMap((suffix) => usable.filter((name) => suffixOf(name) === suffix))[0];
  if (!chosen) throw new ImportFileError('unsupported_file');
  const files = unzipSync(data, {
    filter: (file) => {
      if (file.name !== chosen) return false;
      // The buffer has the declared size and does not grow, so a false size cannot fill the memory.
      if (file.originalSize > MAX_UNPACKED_BYTES) throw new ImportFileError('file_too_large');
      return true;
    },
  });
  return [chosen, files[chosen]];
}

function decode(data: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return new TextDecoder('windows-1255').decode(data);
  }
}

/** Valid stations and the number of rows that had to be skipped. */
export function parseFile(filename: string, data: Uint8Array): { stations: StationFields[]; skipped: number } {
  if (data.length > MAX_FILE_BYTES) throw new ImportFileError('file_too_large');
  let raw: Raw[];
  try {
    if (strFromU8(data.slice(0, 4), true) === 'PK\x03\x04') [filename, data] = unzip(data);
    const suffix = suffixOf(filename);
    if (suffix === '.gpx' || suffix === '.kml') raw = readXml(decode(data));
    else if (suffix === '.csv') raw = readCsv(decode(data));
    else if (suffix === '.json') raw = readJson(decode(data));
    else throw new ImportFileError('unsupported_file');
  } catch (error) {
    // Any parser failure means the same thing to the user.
    throw error instanceof ImportFileError ? error : new ImportFileError('broken_file');
  }
  if (raw.length > MAX_STATIONS) throw new ImportFileError('file_too_large');
  const stations = raw.map(toStation).filter((s) => s !== null);
  if (!stations.length) throw new ImportFileError('no_stations');
  return { stations, skipped: raw.length - stations.length };
}

/** Fills an empty city, address and phone from the official register; given values stay. */
export function enrich<T extends StationFields>(station: T, registry: readonly RegistryRow[]): T {
  if (station.city_he && station.address) return station;
  const knownBrand = station.brand !== UNKNOWN_BRAND;
  let best: RegistryRow | null = null;
  let bestKm = REGISTRY_KM;
  let town = '';
  let townKm = TOWN_KM;
  for (const row of registry) {
    if (Math.abs(row.lat - station.lat) > 0.02) continue;
    const km = distanceKm(station, row);
    if (km <= townKm) [town, townKm] = [row.city, km];
    if (km <= bestKm && (!knownBrand || row.brand === station.brand)) [best, bestKm] = [row, km];
  }
  if (!best) return { ...station, city_he: station.city_he || town };
  return {
    ...station,
    city_he: station.city_he || best.city,
    address: station.address || best.address,
    phone: station.phone || best.phone,
    station_number: station.station_number || best.number,
    brand: knownBrand ? station.brand : best.brand,
  };
}

type Changes = Partial<StationFields>;

/** Fields of `old` to change. A price is replaced only by a price that is not older. */
export function mergeStation(old: StationFields, fresh: StationFields): Changes {
  const changes: Record<string, unknown> = {};
  if (fresh.price_ils) {
    const oldDate = findDate(old.last_updated);
    const newDate = findDate(fresh.last_updated);
    if (!old.price_ils || (newDate && (!oldDate || newDate >= oldDate))) {
      changes['price_ils'] = fresh.price_ils;
      changes['last_updated'] = fresh.last_updated ?? null;
      // A later price without a warning means the station works again.
      if (old.status && newDate && oldDate && newDate > oldDate) changes['status'] = null;
    }
  }
  if (fresh.location_verified && old.location_verified !== true) {
    // The old address belongs to the old point, so both move together.
    for (const key of ['lat', 'lng', 'location_verified', 'address', 'city_he', 'station_number'] as const) {
      if (fresh[key]) changes[key] = fresh[key];
    }
  } else if (fresh.location_verified === false && (old.location_verified ?? null) === null) {
    changes['location_verified'] = false;
  }
  if (fresh.status) changes['status'] = fresh.status;
  for (const key of ['name_he', 'city_he', 'city_en', 'address', 'phone', 'station_number', 'source_refs'] as const) {
    if (!old[key] && fresh[key] && !(key in changes)) changes[key] = fresh[key];
  }
  const before = old as unknown as Record<string, unknown>;
  return Object.fromEntries(Object.entries(changes).filter(([key, value]) => (before[key] ?? null) !== value));
}

type Spot = Pick<StationFields, 'name' | 'brand' | 'lat' | 'lng' | 'location_verified'>;

/** Pairs of indexes, incoming to existing; each station is used once, the closest pair first. */
export function matchStations(existing: readonly Spot[], incoming: readonly Spot[], sameSpot = false): Map<number, number> {
  const pairs: [number, number, number][] = [];
  incoming.forEach((fresh, i) =>
    existing.forEach((old, j) => {
      const km = distanceKm(fresh, old);
      const sameBrand = fresh.brand === old.brand;
      const compatible = sameBrand || fresh.brand === UNKNOWN_BRAND || old.brand === UNKNOWN_BRAND;
      if (fresh.name === old.name) pairs.push([-1, i, j]);
      else if (compatible && km <= SAME_PLACE_KM) pairs.push([km, i, j]);
      else if (sameSpot && km <= SAME_SPOT_KM) pairs.push([SAME_PLACE_KM + km, i, j]);
      else if (sameBrand && fresh.brand !== UNKNOWN_BRAND && km <= APPROXIMATE_KM && old.location_verified === false) {
        pairs.push([km, i, j]);
      }
    }),
  );
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const matches = new Map<number, number>();
  const used = new Set<number>();
  for (const [, i, j] of pairs) {
    if (matches.has(i) || used.has(j)) continue;
    matches.set(i, j);
    used.add(j);
  }
  return matches;
}

export interface MergePlan {
  added: StationFields[];
  updates: Map<string, Changes>;
  /** Final station name for every incoming row. */
  names: string[];
}

/** Stations to add and changes by station name. Nothing is ever removed. */
export function planMerge(existing: readonly StationFields[], incoming: readonly StationFields[], sameSpot = false): MergePlan {
  const matches = matchStations(existing, incoming, sameSpot);
  const taken = new Set(existing.map((s) => s.name));
  const plan: MergePlan = { added: [], updates: new Map(), names: [] };
  incoming.forEach((fresh, i) => {
    const match = matches.get(i);
    if (match !== undefined) {
      const old = existing[match];
      const changes = mergeStation(old, fresh);
      if (Object.keys(changes).length) plan.updates.set(old.name, changes);
      plan.names.push(old.name);
      return;
    }
    // The name is the key, and real files contain several stations called just "דלק".
    const label = !taken.has(fresh.name) || !fresh.city_he ? fresh.name : `${fresh.name}, ${fresh.city_he}`;
    let name = label;
    for (let n = 2; taken.has(name); n++) name = `${label} (${n})`;
    taken.add(name);
    plan.added.push({ ...fresh, name });
    plan.names.push(name);
  });
  return plan;
}
