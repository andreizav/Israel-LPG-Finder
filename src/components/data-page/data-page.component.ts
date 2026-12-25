import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { I18nService } from '../../services/i18n.service';
import { platform } from '../../platform/platform';
import { PwaService } from '../../services/pwa.service';
import { StationService } from '../../services/station.service';
import { SOURCE_LINKS } from '../../shared/source-links';
import { formatDate } from '../../shared/station-utils.ts';
import { PageComponent } from '../../shared/page.component';
import { ChainPriceEntry, ImportReport, SourceReport } from '../../types.ts';

@Component({
  selector: 'app-data-page',
  imports: [PageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page [heading]="i18n.t('data')">
      @if (!pwa.installed()) {
        <section class="panel space-y-3">
          <h2 class="text-lg font-semibold">{{ i18n.t('install') }}</h2>
          <p class="text-muted">{{ i18n.t('installHint') }}</p>
          @if (pwa.canInstall()) {
            <button type="button" class="btn btn-main" (click)="pwa.install()">{{ i18n.t('install') }}</button>
          } @else {
            <p class="text-sm text-muted">{{ i18n.t('installManual') }}</p>
          }
        </section>
      }

      <section class="panel space-y-3">
        <h2 class="text-lg font-semibold">{{ i18n.t('refresh') }}</h2>
        <p class="text-muted">{{ i18n.t('refreshHint') }}</p>
        <button type="button" class="btn btn-main" [disabled]="stations.refreshing()" (click)="stations.refreshPrices()">
          {{ i18n.t(stations.refreshing() ? 'refreshing' : 'refresh') }}
        </button>
        @if (stations.refreshReports(); as reports) {
          <ul class="space-y-1 rounded-xl bg-soft p-4" role="status">
            @for (r of reports; track r.source) {
              <li class="flex justify-between gap-3">
                <span>{{ i18n.sourceName(r.source) }}
                  @if (r.newest) { <span class="text-sm text-muted">{{ r.newest }}</span> }
                </span>
                @if (r.ok) {
                  <span class="text-end"><b class="font-semibold">{{ r.prices }}</b>
                    @if (r.stations_added) { · {{ i18n.t('newStations') }}: {{ r.stations_added }} }</span>
                } @else { <span class="text-danger">{{ i18n.t(r.error ?? 'unreachable') }}</span> }
              </li>
            }
          </ul>
        }
        @if (stations.refreshFailed()) { <p class="font-medium text-danger" role="alert">{{ i18n.t('refreshFailed') }}</p> }
      </section>

      <section class="panel space-y-3">
        <h2 class="text-lg font-semibold">{{ i18n.t('chainTitle') }}</h2>
        <p class="text-muted">{{ i18n.t('chainHint') }}</p>
        <form class="space-y-3" (submit)="saveChain($event)">
          <div class="flex gap-4">
            @for (c of chains; track c) {
              <label class="flex min-h-11 items-center gap-2">
                <input type="radio" name="chain" [value]="c" [checked]="chain() === c" (change)="chain.set(c)" />
                {{ c === 'paz' ? 'Paz' : 'Dor Alon' }}
              </label>
            }
          </div>
          <a class="btn btn-soft" [href]="links[chain()]" target="_blank" rel="noopener">{{ i18n.t('openPage') }}</a>
          <div class="grid gap-3 sm:grid-cols-3">
            <label>{{ i18n.t('priceField') }}
              <input class="field" name="price" type="number" inputmode="decimal" min="1" max="15" step="0.01" required />
            </label>
            <label>{{ i18n.t('eilatPrice') }}
              <input class="field" name="eilat" type="number" inputmode="decimal" min="1" max="15" step="0.01" />
            </label>
            <label>{{ i18n.t('validFrom') }}
              <input class="field" name="date" type="date" [value]="monthStart" [max]="today" required />
            </label>
          </div>
          <button class="btn btn-main" [disabled]="busy()">{{ i18n.t('save') }}</button>
          @if (chainSaved(); as r) {
            <p role="status">{{ i18n.sourceName(r.source) }}. {{ i18n.t('updatedStations') }}: {{ r.prices }}</p>
          }
          @if (chainFailed()) { <p class="font-medium text-danger" role="alert">{{ i18n.t('saveFailed') }}</p> }
        </form>
      </section>

      <section class="panel space-y-3">
        <h2 class="text-lg font-semibold">{{ i18n.t('importTitle') }}</h2>
        <p class="text-muted">{{ i18n.t('importHint') }}</p>
        <p class="text-muted">{{ i18n.t('mylpgHint') }}</p>
        <div class="flex flex-wrap gap-2">
          <a class="btn btn-soft" href="https://www.mylpg.eu/stations/israel/poi/" target="_blank" rel="noopener">
            {{ i18n.t('openMylpg') }}
          </a>
          <label class="btn btn-main cursor-pointer has-focus-visible:outline-3" [class.opacity-50]="busy()">
            {{ i18n.t(busy() ? 'checking' : 'chooseFile') }}
            <input type="file" class="sr-only" [accept]="platform.store ? '' : '.gpx,.kml,.csv,.json,.zip'" [disabled]="busy()" (change)="check($event)" />
          </label>
        </div>

        @if (report(); as r) {
          <div class="rounded-xl bg-soft p-4" role="status">
            @if (!r.dry_run) { <p class="mb-2 font-semibold">{{ i18n.t('applied') }}</p> }
            <dl class="grid grid-cols-[1fr_auto] gap-1">
              <dt>{{ i18n.t('willAdd') }}</dt><dd class="font-semibold">{{ r.added.length }}</dd>
              <dt>{{ i18n.t('willUpdate') }}</dt><dd class="font-semibold">{{ r.updated.length }}</dd>
              <dt>{{ i18n.t('unchanged') }}</dt><dd class="font-semibold">{{ r.unchanged }}</dd>
              <dt>{{ i18n.t('withPrice') }}</dt><dd class="font-semibold">{{ r.with_price }}</dd>
              @if (r.skipped) { <dt>{{ i18n.t('skipped') }}</dt><dd class="font-semibold">{{ r.skipped }}</dd> }
            </dl>
            @if (!r.with_price) { <p class="mt-2 text-muted">{{ i18n.t('fileNoPrices') }}</p> }
            @if (r.dry_run) {
              @if (r.added.length || r.updated.length) {
                <button type="button" class="btn btn-main mt-3 w-full" [disabled]="busy()" (click)="apply()">
                  {{ i18n.t('apply') }}
                </button>
              } @else {
                <p class="mt-2">{{ i18n.t('nothingNew') }}</p>
              }
            }
          </div>
        }
        @if (error(); as message) { <p class="font-medium text-danger" role="alert">{{ message }}</p> }
      </section>

      <section class="panel space-y-3">
        <h2 class="text-lg font-semibold">{{ i18n.t('bundledTitle') }}</h2>
        <p class="text-muted">{{ i18n.t('bundledHint') }}</p>
        <button type="button" class="btn btn-soft" [disabled]="busy()" (click)="loadBundled()">{{ i18n.t('loadList') }}</button>
      </section>

      <section class="panel">
        <h2 class="mb-1 font-semibold">{{ i18n.t('sources') }}</h2>
        <p class="text-sm text-muted">{{ i18n.t('sourcesText') }}
          <a class="underline" [href]="links['community']" target="_blank" rel="noopener">תחנות גפ״מ קרובות אלי</a>.</p>
        <p class="mt-2 text-sm text-muted">{{ i18n.t('disclaimer') }}</p>
        @if (platform.privacyUrl; as url) {
          <a class="inline-flex min-h-11 items-center text-sm text-brand underline" [href]="url" target="_blank" rel="noopener">{{ i18n.t('privacy') }}</a>
        }
      </section>
    </app-page>
  `,
})
export class DataPageComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly pwa = inject(PwaService);
  /** Android hides GPX and KML files when it gets a list of types, so the store app shows all of them. */
  protected readonly platform = platform;
  protected readonly links = SOURCE_LINKS;
  protected readonly chains: readonly ChainPriceEntry['source'][] = ['paz', 'dor-alon'];
  protected readonly chain = signal<ChainPriceEntry['source']>('paz');
  protected readonly chainSaved = signal<SourceReport | null>(null);
  protected readonly chainFailed = signal(false);
  protected readonly today = formatDate(new Date()).split('.').reverse().join('-');
  /** Chains change their lists on the first of the month. */
  protected readonly monthStart = `${this.today.slice(0, 8)}01`;
  protected readonly stations = inject(StationService);
  protected readonly busy = signal(false);
  protected readonly report = signal<ImportReport | null>(null);
  protected readonly error = signal<string | null>(null);
  private file: File | null = null;

  protected check(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    this.file = field.files?.[0] ?? null;
    field.value = ''; // The same file can be chosen again after a fix.
    return this.apply(true);
  }

  protected apply(dryRun = false): Promise<void> {
    const file = this.file;
    return file ? this.run(() => this.stations.importFile(file, dryRun)) : Promise.resolve();
  }

  protected loadBundled(): Promise<void> {
    return this.run(() => this.stations.loadBundled());
  }

  protected async saveChain(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    this.busy.set(true);
    this.chainSaved.set(null);
    this.chainFailed.set(false);
    try {
      const entry = {
        source: this.chain(),
        price: Number(data.get('price')),
        eilat: Number(data.get('eilat')) || null,
        date: String(data.get('date')),
      };
      this.chainSaved.set(await this.stations.setChainPrice(entry));
      for (const name of ['price', 'eilat']) (form.elements.namedItem(name) as HTMLInputElement).value = '';
    } catch {
      this.chainFailed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  private async run(action: () => Promise<ImportReport>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.report.set(null);
    try {
      this.report.set(await action());
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.detail : null;
      this.error.set(this.i18n.error(code, 'importFailed'));
    } finally {
      this.busy.set(false);
    }
  }
}
