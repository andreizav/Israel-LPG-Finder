/** Price sources, as in `backend/sources.py`: pure parsers. A page that changed raises `SourceChanged`. */
import type { LPGStation, PriceKind } from '../types.ts';
import { detectBrand, findDate, isoDate, type StationFields, toStation } from './importer.ts';

export const DELEK_URL = 'https://delek.co.il/%D7%9E%D7%97%D7%99%D7%A8%D7%95%D7%9F/';
export const COMMUNITY_URL =
  'https://docs.google.com/spreadsheets/d/1FDx3CdFpCLxQAKFRqQ1DpiF8l6k46L6M6hWoahuGB30/gviz/tq?tqx=out:json';

/** Israel's southern tip is free of VAT and has its own prices. */
export const EILAT_LAT = 29.7;

export class SourceChanged extends Error {}

export interface ChainPrice {
  brand: string;
  kind: PriceKind;
  price: number;
  eilat: number | null;
  /** YYYY-MM-DD */
  date: string;
}

type Details = Pick<LPGStation, 'hours_week' | 'hours_friday' | 'hours_saturday' | 'gas_available' | 'gas_date'>;

export interface CommunityStation {
  station: StationFields;
  prices: { kind: PriceKind; price: number; date: string }[];
  details: Details;
}

const likely = (price: unknown): price is number => typeof price === 'number' && price >= 1 && price <= 15;

const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: '\u00a0', apos: "'", shekel: '₪' };

function unescapeHtml(page: string): string {
  return page.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

export function parseDelek(source: string): ChainPrice {
  const page = unescapeHtml(source);
  const price = Number(/גפ["״'׳]{1,2}[מם] אוטומטיבי[^]{0,600}?₪\s*([\d.]+)/.exec(page)?.[1]);
  const date = findDate(/עודכן בתאריך\s*:\s*([\d/]+)/.exec(page)?.[1]);
  if (!likely(price) || !date) throw new SourceChanged('delek');
  return { brand: 'Delek', kind: 'list', price, eilat: null, date };
}

/** Months in this format start from zero. */
function gvizDate(value: unknown): string | null {
  const m = /^Date\((\d+),(\d+),(\d+)/.exec(String(value ?? ''));
  return m && isoDate(+m[1], +m[2] + 1, +m[3]);
}

interface Table {
  cols: { label?: string | null }[];
  rows: { c: ({ v?: unknown } | null)[] }[];
}

const COLUMNS = {
  name: 'שם התחנה', price: 'מחיר', date: 'מעודכן לתאריך', coords: 'coords (Latitude,Longitude)', estimate: 'מחיר משוער',
  gas: 'האם יש גז?', gasDate: 'תאריך ושעת דיווח', hours_week: 'שעות א-ה', hours_friday: 'שעות שישי וערב חג',
  hours_saturday: 'שעות שבת וחג',
} as const;

/** `today`: YYYY-MM-DD. */
export function parseCommunity(page: string, today: string): CommunityStation[] {
  let table: Table;
  let labels: string[];
  try {
    table = JSON.parse(page.slice(page.indexOf('{'), page.lastIndexOf('}') + 1)).table;
    labels = table.cols.map((column) => (column.label ?? '').trim());
  } catch {
    throw new SourceChanged('table');
  }
  const at = Object.fromEntries(
    Object.entries(COLUMNS).map(([key, label]) => {
      const index = labels.indexOf(label);
      if (index < 0) throw new SourceChanged(label);
      return [key, index];
    }),
  ) as Record<keyof typeof COLUMNS, number>;

  const found: CommunityStation[] = [];
  for (const { c: cells } of table.rows) {
    const cell = (key: keyof typeof COLUMNS) => cells[at[key]]?.v ?? null;
    const words = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();
    // Legend and totals live in the same sheet; they have no point.
    const [lat, lng] = String(cell('coords') ?? '').split(',').map((part) => (part.trim() ? Number(part) : NaN));
    const name = words(cell('name'));
    // The town is the unnamed second column.
    const city = words(cells[1]?.v).slice(0, 200);
    const full = (!city || name.includes(city) ? name : `${name}, ${city}`).slice(0, 200);
    const station = toStation({
      name: name && full, name_he: full, city_he: city, brand: detectBrand(name), lat, lng, location_verified: true,
      source_refs: 'community',
    });
    if (!station) continue;
    const item: CommunityStation = { station, prices: [], details: {} };
    const seen = gvizDate(cell('date'));
    const price = cell('price');
    const estimate = cell('estimate');
    if (likely(price) && seen && seen <= today) item.prices.push({ kind: 'pump', price, date: seen });
    if (likely(estimate)) item.prices.push({ kind: 'estimate', price: Math.round(estimate * 100) / 100, date: today });
    for (const key of ['hours_week', 'hours_friday', 'hours_saturday'] as const) {
      const hours = cell(key);
      if (typeof hours === 'string' && hours.trim()) item.details[key] = hours.trim().slice(0, 100);
    }
    const gas = words(cell('gas')).toUpperCase();
    const gasDate = gvizDate(cell('gasDate'));
    if ((gas === 'V' || gas === 'X') && gasDate) {
      item.details.gas_available = gas === 'V';
      item.details.gas_date = gasDate;
    }
    found.push(item);
  }
  if (found.length < 20) throw new SourceChanged('too few stations');
  return found;
}
