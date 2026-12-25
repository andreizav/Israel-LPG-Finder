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
