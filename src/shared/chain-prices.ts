/**
 * Official LPG price lists of fuel chains, ₪ per litre. Update by hand from `source` once a month.
 * `max`: the chain calls it a recommended maximum, so a station may be cheaper.
 */
export interface ChainPrice {
  price: number;
  /** Eilat is free of VAT. */
  eilat?: number;
  kind: 'list' | 'max';
  /** DD.MM.YYYY */
  date: string;
  source: string;
}

export const CHAIN_PRICES: Readonly<Record<string, ChainPrice>> = {
  Paz: { price: 4.53, kind: 'list', date: '01.12.2026', source: 'https://www.paz.co.il/price-lists' },
  Delek: { price: 4.36, kind: 'list', date: '02.12.2026', source: 'https://delek.co.il/מחירון/' },
  'Dor Alon': {
    price: 5.61, eilat: 4.76, kind: 'max', date: '01.12.2026', source: 'https://www.doralon.co.il/fuels-price/',
  },
};
