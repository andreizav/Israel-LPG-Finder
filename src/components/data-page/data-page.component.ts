import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { I18nService } from '../../services/i18n.service';
import { PwaService } from '../../services/pwa.service';
import { StationService } from '../../services/station.service';
import { PageComponent } from '../../shared/page.component';
import { ImportReport } from '../../types.ts';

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
        <h2 class="text-lg font-semibold">{{ i18n.t('importTitle') }}</h2>
        <p class="text-muted">{{ i18n.t('importHint') }}</p>
        <p class="text-muted">{{ i18n.t('mylpgHint') }}</p>
        <div class="flex flex-wrap gap-2">
          <a class="btn btn-soft" href="https://www.mylpg.eu/stations/israel/poi/" target="_blank" rel="noopener">
            {{ i18n.t('openMylpg') }}
          </a>
          <label class="btn btn-main cursor-pointer has-focus-visible:outline-3" [class.opacity-50]="busy()">
            {{ i18n.t(busy() ? 'checking' : 'chooseFile') }}
            <input type="file" class="sr-only" accept=".gpx,.kml,.csv,.json,.zip" [disabled]="busy()" (change)="check($event)" />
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
            @if (!r.with_price) { <p class="mt-2 text-warn">{{ i18n.t('fileNoPrices') }}</p> }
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
        <p class="text-sm text-muted">{{ i18n.t('sourcesText') }}</p>
      </section>
    </app-page>
  `,
})
export class DataPageComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly pwa = inject(PwaService);
  private readonly stations = inject(StationService);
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
