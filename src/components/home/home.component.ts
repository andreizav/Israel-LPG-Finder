import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService, Lang } from '../../services/i18n.service';
import { LocationService } from '../../services/location.service';
import { PwaService } from '../../services/pwa.service';
import { StationService } from '../../services/station.service';
import { IconComponent } from '../../shared/icon.component';
import { SortMode } from '../../shared/station-utils.ts';
import { StationCardComponent } from '../station-card/station-card.component';
import { StationMapComponent } from '../station-map/station-map.component';

/** A week without a check: offer it. Nothing is requested by itself. */
const REMIND_AFTER = 7 * 86_400_000;

@Component({
  selector: 'app-home',
  imports: [RouterLink, IconComponent, StationCardComponent, StationMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-dvh flex-col pt-[env(safe-area-inset-top)] lg:grid lg:grid-cols-[26rem_1fr] lg:grid-rows-[auto_1fr]">
      <header class="space-y-3 border-b border-line bg-card p-3 lg:border-e">
        <div class="flex items-center gap-1">
          <h1 class="me-auto ps-1 text-xl font-semibold">{{ i18n.t('title') }}</h1>
          <select class="min-h-11 rounded-xl bg-card px-2 hover:bg-soft" [attr.aria-label]="i18n.t('language')"
            [value]="i18n.lang()" (change)="setLang($event)">
            <option value="he" [selected]="i18n.lang() === 'he'">עברית</option>
            <option value="ru" [selected]="i18n.lang() === 'ru'">Русский</option>
            <option value="en" [selected]="i18n.lang() === 'en'">English</option>
          </select>
          <button type="button" class="btn-icon" [disabled]="stations.refreshing()" (click)="stations.refreshPrices()"
            [title]="i18n.t('refresh')" [attr.aria-label]="i18n.t('refresh')">
            <app-icon name="refresh" [class.animate-spin]="stations.refreshing()" />
          </button>
          <a routerLink="/data" class="btn-icon" [title]="i18n.t('data')" [attr.aria-label]="i18n.t('data')">
            <app-icon name="data" />
          </a>
          <a routerLink="/add" class="btn-icon" [title]="i18n.t('add')" [attr.aria-label]="i18n.t('add')">
            <app-icon name="plus" />
          </a>
        </div>

        <div class="relative">
          <app-icon name="search" class="pointer-events-none absolute inset-y-0 start-3 items-center text-muted" />
          <input type="search" class="field px-11 [&::-webkit-search-cancel-button]:hidden" #search
            [value]="stations.query()" (input)="stations.query.set(search.value)"
            [placeholder]="i18n.t('search')" [attr.aria-label]="i18n.t('search')" />
          @if (stations.query()) {
            <button type="button" class="btn-icon absolute end-0 top-0" (click)="stations.query.set('')"
              [attr.aria-label]="i18n.t('clearSearch')"><app-icon name="close" /></button>
          }
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="flex flex-1 rounded-xl bg-soft p-1" role="group" [attr.aria-label]="i18n.t('sort')">
            @for (mode of sorts; track mode) {
              <button type="button" class="min-h-9 flex-1 whitespace-nowrap rounded-lg px-2 text-sm font-medium"
                [class.bg-card]="stations.sort() === mode" [class.shadow-sm]="stations.sort() === mode"
                [class.text-muted]="stations.sort() !== mode" [attr.aria-pressed]="stations.sort() === mode"
                [disabled]="mode === 'near' && location.busy()" (click)="setSort(mode)">{{ i18n.t(mode) }}</button>
            }
          </div>
          <select class="min-h-11 max-w-36 rounded-xl border border-line bg-card px-2 text-sm" #brand
            [attr.aria-label]="i18n.t('brand')" (change)="stations.brand.set(brand.value)">
            <option value="" [selected]="!stations.brand()">{{ i18n.t('allBrands') }}</option>
            @for (name of stations.brands(); track name) {
              <option [value]="name" [selected]="stations.brand() === name">{{ i18n.brandName(name) }}</option>
            }
          </select>
        </div>
        @if (location.failed()) {
          <p class="text-sm text-warn" role="alert">{{ i18n.t('locateFailed') }}</p>
        }
        @if (stations.copyFrom(); as date) {
          <p class="text-sm text-warn" role="status">{{ i18n.t('savedCopy') }} <bdi>{{ i18n.dateTime(date) }}</bdi></p>
        }
        @if (pwa.canInstall() && !pwa.dismissed()) {
          <div class="flex items-center gap-1">
            <button type="button" class="btn btn-soft flex-1" (click)="pwa.install()">{{ i18n.t('install') }}</button>
            <button type="button" class="btn-icon" (click)="pwa.dismiss()" [attr.aria-label]="i18n.t('close')">
              <app-icon name="close" />
            </button>
          </div>
        }
      </header>

      <main class="relative min-h-0 flex-1 lg:contents">
        <section class="h-full overflow-y-auto p-3 pb-24 lg:col-start-1 lg:row-start-2 lg:block lg:border-e lg:border-line lg:pb-3"
          [class.hidden]="stations.view() === 'map'">
          @switch (stations.state()) {
            @case ('loading') {
              <p class="sr-only" role="status">{{ i18n.t('loading') }}</p>
              @for (n of [1, 2, 3, 4, 5]; track n) {
                <div class="mb-2 h-28 animate-pulse rounded-2xl bg-soft"></div>
              }
            }
            @case ('failed') {
              <div class="py-16 text-center" role="alert">
                <p class="mb-4">{{ i18n.t('loadFailed') }}</p>
                <button type="button" class="btn btn-main" (click)="stations.load()">{{ i18n.t('retry') }}</button>
              </div>
            }
            @default {
              @if (!stations.stations().length) {
                <div class="py-16 text-center">
                  <h2 class="text-lg font-semibold">{{ i18n.t('noStations') }}</h2>
                  <p class="mb-4 mt-1 text-muted">{{ i18n.t('noStationsHint') }}</p>
                  <button type="button" class="btn btn-main" [disabled]="loadingList()" (click)="loadList()">
                    {{ i18n.t('loadList') }}
                  </button>
                  @if (listFailed()) {
                    <p class="mt-3 text-sm text-danger" role="alert">{{ i18n.t('importFailed') }}</p>
                  }
                </div>
              } @else if (!stations.visible().length) {
                <div class="py-16 text-center">
                  <p class="mb-4 text-muted">{{ i18n.t('nothingFound') }}</p>
                  <button type="button" class="btn btn-soft" (click)="stations.resetFilters()">
                    {{ i18n.t('resetFilters') }}
                  </button>
                </div>
              } @else {
                <p class="mb-2 px-1 text-sm text-muted" role="status">
                  {{ i18n.t('shown') }}: {{ stations.visible().length }} ·
                  @if (stations.refreshing()) { {{ i18n.t('refreshing') }} }
                  @else if (stations.refreshFailed()) { <span class="text-danger">{{ i18n.t('refreshFailed') }}</span> }
                  @else if (stations.checkedAt(); as date) {
                    {{ i18n.t('checked') }} <bdi>{{ i18n.dateTime(date) }}</bdi>
                    @if (someFailed()) { · <a routerLink="/data" class="text-warn underline">{{ i18n.t('someFailed') }}</a> }
                  } @else { {{ i18n.t('neverChecked') }} }
                </p>
                @if (pricesOld() && !stations.refreshing()) {
                  <button type="button" class="btn btn-main mb-2 w-full" (click)="stations.refreshPrices()">
                    <app-icon name="refresh" />{{ i18n.t('refresh') }}
                  </button>
                }
                @for (station of stations.visible(); track station.name) {
                  <app-station-card class="mb-2" [station]="station" />
                }
              }
            }
          }
        </section>

        <section class="relative h-full lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block"
          [class.hidden]="stations.view() === 'list'">
          <app-station-map [stations]="stations.visible()" [(selected)]="stations.selected" />
          <button type="button" class="btn absolute start-3 top-3 border border-line bg-card shadow-md"
            [disabled]="location.busy()" (click)="location.locate()">
            <app-icon name="locate" />{{ i18n.t('locate') }}
          </button>
          @if (selected(); as station) {
            <div class="absolute inset-x-3 bottom-20 mx-auto max-w-md drop-shadow-lg lg:bottom-6">
              <app-station-card [station]="station" />
              <button type="button" class="btn-icon absolute -top-3 end-0 size-9! rounded-full! border border-line bg-card"
                (click)="stations.selected.set(null)" [attr.aria-label]="i18n.t('close')">
                <app-icon name="close" />
              </button>
            </div>
          }
        </section>

        <button type="button" (click)="toggleView()"
          class="btn btn-main absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 rounded-full! px-6 shadow-lg lg:hidden">
          <app-icon [name]="other()" />{{ i18n.t(other()) }}
        </button>
      </main>
    </div>
  `,
})
export class HomeComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly stations = inject(StationService);
  protected readonly location = inject(LocationService);
  protected readonly pwa = inject(PwaService);

  protected readonly sorts: SortMode[] = ['near', 'price', 'city'];
  protected readonly loadingList = signal(false);
  protected readonly listFailed = signal(false);
  protected readonly other = computed(() => (this.stations.view() === 'list' ? 'map' : 'list'));
  protected readonly someFailed = computed(() => this.stations.refreshReports()?.some((r) => !r.ok) ?? false);
  protected readonly pricesOld = computed(() => {
    const date = this.stations.checkedAt();
    return !date || Date.now() - date.getTime() > REMIND_AFTER;
  });
  protected readonly selected = computed(() =>
    this.stations.visible().find((s) => s.name === this.stations.selected()),
  );

  protected setLang(event: Event): void {
    this.i18n.lang.set((event.target as HTMLSelectElement).value as Lang);
  }

  protected toggleView(): void {
    this.stations.view.set(this.other());
  }

  protected async setSort(mode: SortMode): Promise<void> {
    if (mode === 'near' && !(await this.location.locate())) return;
    this.stations.sort.set(mode);
  }

  protected async loadList(): Promise<void> {
    this.loadingList.set(true);
    this.listFailed.set(false);
    try {
      await this.stations.loadBundled();
    } catch {
      this.listFailed.set(true);
    } finally {
      this.loadingList.set(false);
    }
  }
}
