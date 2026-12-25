import type { LPGStation, Point } from '../types.ts';
import { CHAIN_PRICES } from './chain-prices.ts';

export type SortMode = 'near' | 'price' | 'city';

export const FRESH_PRICE_DAYS = 90;
const DAY = 86_400_000;

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function parseDate(value: string | null | undefined): Date | null {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value ?? '');
  return match ? new Date(+match[3], +match[2] - 1, +match[1]) : null;
}

export function formatDate(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(date.getDate())}.${two(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function priceAgeDays(station: LPGStation, now: Date): number | null {
  const date = parseDate(station.last_updated);
  return station.price_ils && date ? Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY)) : null;
}

export function hasFreshPrice(station: LPGStation, now: Date): boolean {
  const age = priceAgeDays(station, now);
  return age !== null && age <= FRESH_PRICE_DAYS;
}

/** Chains publish monthly; after this the list says nothing about today. */
const CHAIN_PRICE_DAYS = 45;
const EILAT_LAT = 29.7;

export interface ShownPrice {
  value: number;
  /** `station`: recent, seen at the pump; `list`/`max`: price list of the chain; `old`: at the pump long ago. */
  kind: 'station' | 'list' | 'max' | 'old';
  /** DD.MM.YYYY */
  date: string | null;
  source?: string;
}

/** The most useful price known today. */
export function shownPrice(station: LPGStation, now: Date): ShownPrice | null {
  const own = station.price_ils;
  const date = station.last_updated ?? null;
  if (own && hasFreshPrice(station, now)) return { value: own, kind: 'station', date };
  // The register number proves the chain; other brands were typed in by people.
  const chain = station.station_number ? CHAIN_PRICES[station.brand] : undefined;
  if (chain && now.getTime() - parseDate(chain.date)!.getTime() < CHAIN_PRICE_DAYS * DAY) {
    const value = station.lat < EILAT_LAT ? chain.eilat : chain.price;
    if (value) return { value, kind: chain.kind, date: chain.date, source: chain.source };
  }
  return own ? { value: own, kind: 'old', date } : null;
}

export function priceText(price: ShownPrice): string {
  return { station: '', old: '', list: '≈ ', max: '≤ ' }[price.kind] + price.value.toFixed(2);
}

const COPY_AFTER = 10 * 60_000;

/** The service worker keeps the original `Date` header, so an old one means a stored reply. */
export function savedCopyDate(header: string | null, now: Date): Date | null {
  const date = new Date(header ?? '');
  return now.getTime() - date.getTime() > COPY_AFTER ? date : null;
}

/** Quotes and dashes differ between sources: `ג׳ת`, `ג'ת` and `גת` are one search. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/['"`׳״’‘“”]/g, '')
    .replace(/[-–־_/.,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesQuery(station: LPGStation, query: string): boolean {
  const text = normalize(
    [station.name, station.name_he, station.city_he, station.city_en, station.address, station.brand].join(' '),
  );
  return normalize(query)
    .split(' ')
    .every((word) => text.includes(word));
}

export function sortStations(stations: LPGStation[], mode: SortMode, me: Point | null, now: Date): LPGStation[] {
  const byCity = (a: LPGStation, b: LPGStation) =>
    (a.city_he || '\uffff').localeCompare(b.city_he || '\uffff', 'he') || a.name.localeCompare(b.name, 'he');
  // An old price says little, so every current one goes first.
  const prices = new Map(mode === 'price' ? stations.map((s) => [s, shownPrice(s, now)]) : []);
  const priceRank = (s: LPGStation) => {
    const price = prices.get(s);
    return !price ? 2 : price.kind === 'old' ? 1 : 0;
  };
  return [...stations].sort((a, b) => {
    if (mode === 'near' && me) return distanceKm(me, a) - distanceKm(me, b);
    if (mode === 'price') {
      return priceRank(a) - priceRank(b) || (prices.get(a)?.value ?? 0) - (prices.get(b)?.value ?? 0) || byCity(a, b);
    }
    return byCity(a, b);
  });
}

export const wazeLink = (p: Point) => `https://waze.com/ul?ll=${p.lat}%2C${p.lng}&navigate=yes`;
export const googleLink = (p: Point) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat}%2C${p.lng}&travelmode=driving`;
