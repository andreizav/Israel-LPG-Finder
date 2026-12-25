export interface LPGStation {
  name: string;
  name_he?: string | null;
  city_he?: string | null;
  city_en?: string | null;
  address?: string | null;
  brand: string;
  price_ils?: number | null;
  /** DD.MM.YYYY */
  last_updated?: string | null;
  status?: string | null;
  on_highway?: boolean | null;
  source_refs?: string | null;
  lat: number;
  lng: number;
  comment?: string | null;
  phone?: string | null;
  station_number?: number | null;
  /** `false`: the point on the map is approximate. */
  location_verified?: boolean | null;
  hours_week?: string | null;
  hours_friday?: string | null;
  hours_saturday?: string | null;
  gas_available?: boolean | null;
  /** YYYY-MM-DD */
  gas_date?: string | null;
  prices?: StationPrice[];
}

export type PriceKind = 'pump' | 'list' | 'max' | 'estimate';

export interface StationPrice {
  source: string;
  kind: PriceKind;
  price: number;
  /** DD.MM.YYYY */
  date: string;
  checked_at?: string;
}

export interface SourceReport {
  source: string;
  ok: boolean;
  prices: number;
  stations_added: number;
  newest: string | null;
  error: 'unreachable' | 'changed' | null;
}

export interface ChainPriceEntry {
  source: 'paz' | 'dor-alon';
  price: number;
  eilat: number | null;
  /** YYYY-MM-DD */
  date: string;
}

export interface ImportReport {
  dry_run: boolean;
  found: number;
  with_price: number;
  added: string[];
  updated: string[];
  unchanged: number;
  skipped: number;
}

export interface Point {
  lat: number;
  lng: number;
}
