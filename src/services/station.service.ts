import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../environments/environment';
import { lastCheck, matchesQuery, savedCopyDate, SortMode, sortStations } from '../shared/station-utils.ts';
import { ChainPriceEntry, ImportReport, LPGStation, SourceReport } from '../types.ts';
import { LocationService } from './location.service';

@Injectable({ providedIn: 'root' })
export class StationService {
  private readonly http = inject(HttpClient);
  private readonly location = inject(LocationService);
  private readonly url = `${environment.apiUrl}/stations`;

  readonly stations = signal<LPGStation[]>([]);
  readonly state = signal<'loading' | 'ready' | 'failed'>('loading');

  /** Set when the server did not answer and the list comes from this device. */
  readonly copyFrom = signal<Date | null>(null);

  // Kept here, so that the list looks the same after a visit to a station page.
  readonly query = signal('');
  readonly brand = signal('');
  readonly sort = signal<SortMode>('city');
  readonly view = signal<'list' | 'map'>('list');
  readonly selected = signal<string | null>(null);

  readonly brands = computed(() => [...new Set(this.stations().map((s) => s.brand))].sort());

  readonly visible = computed(() => {
    const brand = this.brand();
    const query = this.query();
    const found = this.stations().filter((s) => (!brand || s.brand === brand) && matchesQuery(s, query));
    return sortStations(found, this.sort(), this.location.position(), new Date());
  });

  constructor() {
    void this.load();
    // On the very first visit the list arrives before the service worker, so it is not stored yet.
    const worker = navigator.serviceWorker;
    if (worker && !worker.controller) {
      worker.addEventListener('controllerchange', () => void this.load(), { once: true });
    }
    // Back in range of the server: replace the saved copy.
    addEventListener('online', () => void this.load());
  }

  async load(): Promise<void> {
    if (!this.stations().length) this.state.set('loading');
    try {
      const reply = await firstValueFrom(this.http.get<LPGStation[]>(this.url, { observe: 'response' }));
      this.stations.set(reply.body ?? []);
      this.copyFrom.set(savedCopyDate(reply.headers.get('Date'), new Date()));
      this.state.set('ready');
    } catch (error) {
      console.error('Stations request failed', error);
      this.state.set('failed');
    }
  }

  find(name: string): LPGStation | undefined {
    return this.stations().find((s) => s.name === name);
  }

  resetFilters(): void {
    this.query.set('');
    this.brand.set('');
  }

  async add(station: LPGStation): Promise<void> {
    const created = await firstValueFrom(this.http.post<LPGStation>(this.url, station));
    this.stations.update((all) => [...all, created]);
  }

  async update(name: string, station: LPGStation): Promise<void> {
    const saved = await firstValueFrom(this.http.put<LPGStation>(this.stationUrl(name), station));
    this.stations.update((all) => all.map((s) => (s.name === name ? saved : s)));
  }

  async remove(name: string): Promise<void> {
    await firstValueFrom(this.http.delete(this.stationUrl(name)));
    this.stations.update((all) => all.filter((s) => s.name !== name));
    if (this.selected() === name) this.selected.set(null);
  }

  async loadBundled(): Promise<ImportReport> {
    const report = await firstValueFrom(this.http.post<ImportReport>(`${this.url}/load-bundled`, null));
    await this.load();
    return report;
  }

  async importFile(file: File, dryRun: boolean): Promise<ImportReport> {
    const report = await firstValueFrom(
      this.http.post<ImportReport>(`${this.url}/import`, await file.arrayBuffer(), {
        params: { filename: file.name, dry_run: dryRun },
        headers: { 'Content-Type': 'application/octet-stream' },
      }),
    );
    if (!dryRun) await this.load();
    return report;
  }

  readonly refreshing = signal(false);
  readonly refreshReports = signal<SourceReport[] | null>(null);
  readonly refreshFailed = signal(false);
  readonly checkedAt = computed(() => lastCheck(this.stations()));

  /** Asks the server to read the price sources. Only by a tap. */
  async refreshPrices(): Promise<void> {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.refreshFailed.set(false);
    try {
      const url = `${environment.apiUrl}/prices/refresh`;
      const reports = await firstValueFrom(this.http.post<SourceReport[]>(url, null));
      this.refreshReports.set(reports);
      this.refreshFailed.set(reports.every((r) => !r.ok));
      await this.load();
    } catch {
      this.refreshFailed.set(true);
    } finally {
      this.refreshing.set(false);
    }
  }

  /** A price read by a person on the site of a chain. */
  async setChainPrice(entry: ChainPriceEntry): Promise<SourceReport> {
    const report = await firstValueFrom(this.http.post<SourceReport>(`${environment.apiUrl}/prices/chain`, entry));
    await this.load();
    return report;
  }

  private stationUrl(name: string): string {
    return `${this.url}/${encodeURIComponent(name)}`;
  }
}
