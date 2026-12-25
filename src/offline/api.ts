/**
 * Answers the same requests as the server (`backend/routers.py`, `backend/prices.py`) from this device,
 * so the interface does not know whether a server exists.
 */
import { formatDate } from '../shared/station-utils.ts';
import type { ChainPriceEntry, ImportReport, LPGStation, PriceKind, SourceReport } from '../types.ts';
import {
  dotted, enrich, findDate, ImportFileError, parseFile, planMerge, type RegistryRow, type StationFields, toStation,
} from './importer.ts';
import {
  type ChainPrice, COMMUNITY_URL, type CommunityStation, DELEK_URL, EILAT_LAT, parseCommunity, parseDelek,
} from './sources.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export interface Device {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  bundled(): Promise<readonly object[]>;
  registry(): Promise<readonly RegistryRow[]>;
  /** The text of a page; rejects when it is out of reach. */
  page(url: string): Promise<string>;
  now(): Date;
}

export interface ApiRequest {
  method: string;
  /** Without `/api`. */
  path: string;
  query?: (name: string) => string | null;
  body?: unknown;
}

interface NewPrice {
  name: string;
  kind: PriceKind;
  price: number;
  /** YYYY-MM-DD */
  date: string;
}

/** The sources are other people's sites: many taps make one request. */
const PAUSE = 300_000;
const TYPED_CHAINS = { paz: ['Paz', 'list'], 'dor-alon': ['Dor Alon', 'max'] } as const;

const iso = (date: Date) => formatDate(date).split('.').reverse().join('-');

export function createApi(device: Device): (request: ApiRequest) => Promise<unknown> {
  let queue: Promise<unknown> = Promise.resolve();
  let cache: LPGStation[] | null = null;
  let refreshing = false;
  let last: { time: number; reports: SourceReport[] } | null = null;

  /** One change at a time: a note saved during a price update must not be lost. */
  function exclusive<T>(action: () => Promise<T>): Promise<T> {
    const result = queue.then(action);
    queue = result.catch(() => undefined);
    return result;
  }

  async function store(stations: LPGStation[]): Promise<void> {
    await device.write(JSON.stringify({ version: 1, stations }));
    cache = stations;
  }

  async function load(): Promise<LPGStation[]> {
    if (cache) return cache;
    const saved = await device.read();
    if (saved) cache = JSON.parse(saved).stations as LPGStation[];
    // The first start: nobody should meet an empty map.
    else await merge([], await bundled());
    return cache!;
  }

  const bundled = async () => (await device.bundled()).map((row) => toStation(row as Record<string, unknown>)).filter((s) => s !== null);

  async function merge(existing: LPGStation[], incoming: StationFields[], skipped = 0, dryRun = false): Promise<ImportReport> {
    const registry = await device.registry();
    const plan = planMerge(existing, incoming.map((s) => enrich(s, registry)));
    if (!dryRun) await store(applied(existing, plan.added, plan.updates));
    return {
      dry_run: dryRun,
      found: incoming.length,
      with_price: incoming.filter((s) => s.price_ils).length,
      added: plan.added.map((s) => s.name),
      updated: [...plan.updates.keys()],
      unchanged: incoming.length - plan.added.length - plan.updates.size,
      skipped,
    };
  }

  function applied(existing: LPGStation[], added: StationFields[], updates: Map<string, Partial<LPGStation>>): LPGStation[] {
    return [
      ...existing.map((s) => ({ ...s, ...updates.get(s.name) })),
      ...added.map((s) => ({ ...s, prices: [] })),
    ];
  }

  /** Keeps the latest price of each source and kind. */
  function withPrices(stations: LPGStation[], source: string, prices: NewPrice[]): LPGStation[] {
    const checked_at = device.now().toISOString();
    const byName = new Map<string, NewPrice[]>();
    for (const price of prices) byName.set(price.name, [...(byName.get(price.name) ?? []), price]);
    return stations.map((station) => {
      let known = station.prices ?? [];
      for (const { kind, price, date } of byName.get(station.name) ?? []) {
        const old = known.find((p) => p.source === source && p.kind === kind);
        if (old && (findDate(old.date) ?? '') > date) continue;
        known = [...known.filter((p) => p !== old), { source, kind, price, date: dotted(date), checked_at }];
      }
      return known === station.prices ? station : { ...station, prices: known };
    });
  }

  function chainPrices(stations: LPGStation[], chain: ChainPrice): NewPrice[] {
    return stations.flatMap((s) => {
      // The register number proves the chain; other brands were typed in by people.
      if (s.brand !== chain.brand || !s.station_number) return [];
      const price = s.lat < EILAT_LAT ? chain.eilat : chain.price;
      return price ? [{ name: s.name, kind: chain.kind, price, date: chain.date }] : [];
    });
  }

  async function saveCommunity(existing: LPGStation[], items: CommunityStation[]) {
    const registry = await device.registry();
    const known = planMerge(existing, items.map((i) => i.station), true).names;
    const names = new Set(existing.map((s) => s.name));
    // A new station is worth adding only with a price.
    const useful = items.filter((item, i) => names.has(known[i]) || item.prices.length);
    const plan = planMerge(existing, useful.map((item) => enrich(item.station, registry)), true);
    const details = new Map(useful.map((item, i) => [plan.names[i], item.details]));
    const stations = applied(existing, plan.added, plan.updates).map((s) => ({ ...s, ...details.get(s.name) }));
    const prices = useful.flatMap((item, i) => item.prices.map((p) => ({ name: plan.names[i], ...p })));
    return { stations, prices, added: plan.added.length };
  }

  async function read<T>(url: string, parse: (page: string) => T): Promise<{ data: T } | { error: 'unreachable' | 'changed' }> {
    let page: string;
    try {
      page = await device.page(url);
    } catch (error) {
      console.warn('Price source is unreachable', url, error);
      return { error: 'unreachable' };
    }
    try {
      return { data: parse(page) };
    } catch (error) {
      console.warn('Price source has changed', url, error);
      return { error: 'changed' };
    }
  }

  const report = (source: string, prices: NewPrice[], added = 0): SourceReport => {
    const dates = prices.filter((p) => p.kind !== 'estimate').map((p) => p.date).sort();
    const newest = dates.at(-1);
    return {
      source, ok: true, prices: new Set(prices.map((p) => p.name)).size, stations_added: added,
      newest: newest ? dotted(newest) : null, error: null,
    };
  };
  const failure = (source: string, error: 'unreachable' | 'changed'): SourceReport => ({
    source, ok: false, prices: 0, stations_added: 0, newest: null, error,
  });

  async function refresh(): Promise<SourceReport[]> {
    if (refreshing) throw new ApiError(409, 'refresh_running');
    if (last && device.now().getTime() - last.time < PAUSE) return last.reports;
    refreshing = true;
    try {
      const today = iso(device.now());
      // The network is slow, so it stays outside of the queue.
      const [community, delek] = await Promise.all([
        read(COMMUNITY_URL, (page) => parseCommunity(page, today)),
        read(DELEK_URL, parseDelek),
      ]);
      const reports = await exclusive(async () => {
        let stations = await load();
        const result: SourceReport[] = [];
        // New stations first, so that they get the price of their chain as well.
        if ('error' in community) result.push(failure('community', community.error));
        else {
          const saved = await saveCommunity(stations, community.data);
          stations = withPrices(saved.stations, 'community', saved.prices);
          result.push(report('community', saved.prices, saved.added));
        }
        if ('error' in delek) result.push(failure('delek', delek.error));
        else {
          const prices = chainPrices(stations, delek.data);
          stations = withPrices(stations, 'delek', prices);
          result.push(report('delek', prices));
        }
        if (result.some((r) => r.ok)) await store(stations);
        return result;
      });
      if (reports.every((r) => r.ok)) last = { time: device.now().getTime(), reports };
      return reports;
    } finally {
      refreshing = false;
    }
  }

  function setChainPrice(entry: ChainPriceEntry): Promise<SourceReport> {
    const chain = TYPED_CHAINS[entry.source];
    const inRange = (price: number) => price >= 1 && price <= 15;
    const date = findDate(entry.date);
    if (!chain || !inRange(entry.price) || (entry.eilat !== null && !inRange(entry.eilat)) || !date || date > iso(device.now())) {
      throw new ApiError(422, 'invalid_price');
    }
    return exclusive(async () => {
      const stations = await load();
      const [brand, kind] = chain;
      const prices = chainPrices(stations, { brand, kind, price: entry.price, eilat: entry.eilat, date });
      await store(withPrices(stations, entry.source, prices));
      return report(entry.source, prices);
    });
  }

  function valid(body: unknown): StationFields {
    const station = toStation((body ?? {}) as Record<string, unknown>);
    if (!station) throw new ApiError(422, 'invalid_station');
    return station;
  }

  const save = (name: string | null, body: unknown) =>
    exclusive(async () => {
      const fresh = valid(body);
      const stations = await load();
      const old = name === null ? null : stations.find((s) => s.name === name);
      if (old === undefined) throw new ApiError(404, 'not_found');
      if (stations.some((s) => s !== old && s.name === fresh.name)) throw new ApiError(409, 'name_taken');
      const saved: LPGStation = { ...(old ?? { prices: [] }), ...fresh };
      await store(old ? stations.map((s) => (s === old ? saved : s)) : [...stations, saved]);
      return saved;
    });

  return async ({ method, path, query, body }) => {
    const route = `${method} ${path}`;
    if (route === 'GET /stations') return exclusive(load);
    if (route === 'POST /stations') return save(null, body);
    if (route === 'POST /stations/load-bundled') return exclusive(async () => merge(await load(), await bundled()));
    if (route === 'POST /stations/import') {
      try {
        const { stations, skipped } = parseFile(query?.('filename') ?? '', new Uint8Array(body as ArrayBuffer));
        return await exclusive(async () => merge(await load(), stations, skipped, query?.('dry_run') !== 'false'));
      } catch (error) {
        throw error instanceof ImportFileError ? new ApiError(422, error.message) : error;
      }
    }
    if (route === 'POST /prices/refresh') return refresh();
    if (route === 'POST /prices/chain') return setChainPrice(body as ChainPriceEntry);
    const name = path.startsWith('/stations/') ? decodeURIComponent(path.slice('/stations/'.length)) : null;
    if (name && method === 'PUT') return save(name, body);
    if (name && method === 'DELETE') {
      return exclusive(async () => {
        const stations = await load();
        if (!stations.some((s) => s.name === name)) throw new ApiError(404, 'not_found');
        await store(stations.filter((s) => s.name !== name));
        return { ok: true };
      });
    }
    throw new ApiError(404, 'not_found');
  };
}
