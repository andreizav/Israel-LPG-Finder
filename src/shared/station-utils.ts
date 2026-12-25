import type { LPGStation, Point, StationPrice } from '../types.ts';

export type SortMode = 'near' | 'price' | 'city';

/** LPG prices change every month, so an older one says little about today. */
export const FRESH_PRICE_DAYS = 45;
const GAS_REPORT_DAYS = 14;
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

export function ageDays(date: string | null | undefined, now: Date): number | null {
  const parsed = parseDate(date);
  return parsed ? Math.max(0, Math.floor((now.getTime() - parsed.getTime()) / DAY)) : null;
}

const isFresh = (price: StationPrice, now: Date) => (ageDays(price.date, now) ?? Infinity) <= FRESH_PRICE_DAYS;

export interface ShownPrice extends StationPrice {
  fresh: boolean;
  /** How the other current sources compare; `null` when there is nothing to compare with. */
  check: 'agree' | 'differ' | null;
}

/** Every known price, the most useful first: seen at the pump, then the chain, then a calculation. */
export function allPrices(station: LPGStation, now: Date): StationPrice[] {
  const prices = [...(station.prices ?? [])];
  if (station.price_ils) {
    // Typed in by the users of this app; an undated one counts as old.
    prices.push({ source: 'station', kind: 'pump', price: station.price_ils, date: station.last_updated ?? '' });
  }
  const order = { pump: 0, list: 1, estimate: 2, max: 3 };
  const rank = (p: StationPrice) => (isFresh(p, now) ? order[p.kind] : 10);
  const time = (p: StationPrice) => parseDate(p.date)?.getTime() ?? 0;
  return prices.sort((a, b) => rank(a) - rank(b) || time(b) - time(a));
}

const AGREE = 0.15;
const DIFFER = 0.5;

export function shownPrice(station: LPGStation, now: Date): ShownPrice | null {
  const [best, ...others] = allPrices(station, now);
  if (!best) return null;
  const fresh = isFresh(best, now);
  // A maximum says only what the price cannot exceed, and a source cannot confirm itself.
  const gaps = others
    .filter((p) => p.kind !== 'max' && p.source !== best.source && isFresh(p, now))
    .map((p) => Math.abs(p.price - best.price));
  const check =
    !fresh || best.kind === 'max' || !gaps.length
      ? null
      : Math.min(...gaps) <= AGREE + 1e-9 ? 'agree' : Math.max(...gaps) >= DIFFER ? 'differ' : null;
  return { ...best, fresh, check };
}

export function priceText(price: StationPrice): string {
  return { pump: '', list: '≈ ', estimate: '≈ ', max: '≤ ' }[price.kind] + price.price.toFixed(2);
}

/** `null` when nobody reported lately. */
export function gasReport(station: LPGStation, now: Date): { available: boolean; date: string } | null {
  if (typeof station.gas_available !== 'boolean' || !station.gas_date) return null;
  const date = station.gas_date.split('-').reverse().join('.');
  const age = ageDays(date, now);
  return age !== null && age <= GAS_REPORT_DAYS ? { available: station.gas_available, date } : null;
}

/** When the community table was last read; prices typed in by hand do not count. */
export function lastCheck(stations: LPGStation[]): Date | null {
  let latest = 0;
  for (const s of stations) {
    for (const p of s.prices ?? []) {
      if (p.source === 'community') latest = Math.max(latest, Date.parse(p.checked_at ?? '') || 0);
    }
  }
  return latest ? new Date(latest) : null;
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
    return !price ? 2 : price.fresh ? 0 : 1;
  };
  return [...stations].sort((a, b) => {
    if (mode === 'near' && me) return distanceKm(me, a) - distanceKm(me, b);
    if (mode === 'price') {
      return priceRank(a) - priceRank(b) || (prices.get(a)?.price ?? 0) - (prices.get(b)?.price ?? 0) || byCity(a, b);
    }
    return byCity(a, b);
  });
}

export const wazeLink = (p: Point) => `https://waze.com/ul?ll=${p.lat}%2C${p.lng}&navigate=yes`;
export const googleLink = (p: Point) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat}%2C${p.lng}&travelmode=driving`;
