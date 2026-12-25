import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../../services/i18n.service';
import { LocationService } from '../../services/location.service';
import { StationService } from '../../services/station.service';
import { IconComponent } from '../../shared/icon.component';
import { PageComponent } from '../../shared/page.component';
import { SOURCE_LINKS } from '../../shared/source-links';
import {
  allPrices, distanceKm, formatDate, gasReport, googleLink, priceText, shownPrice, wazeLink,
} from '../../shared/station-utils.ts';
import { LPGStation } from '../../types.ts';

@Component({
  selector: 'app-station-detail',
  imports: [RouterLink, IconComponent, PageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (station(); as s) {
      <app-page [heading]="i18n.stationName(s)">
        <a action [routerLink]="['/station', s.name, 'edit']" class="btn-icon" [attr.aria-label]="i18n.t('edit')">
          <app-icon name="edit" />
        </a>

        <section class="panel">
          <p class="text-muted">
            {{ i18n.brandName(s.brand) }} · <bdi>{{ i18n.cityName(s) }}</bdi>
            @if (distance(); as d) { · {{ d }} }
          </p>
          @if (price(); as p) {
            <p class="mt-3 text-4xl font-semibold" [class.text-brand]="p.fresh && p.kind === 'pump'" [class.text-muted]="!p.fresh">
              <bdi>{{ text(p) }} ₪</bdi>
              <span class="ms-1.5 text-base font-normal text-muted">{{ i18n.t('perLitre') }}</span>
            </p>
            <p class="mt-1 text-sm text-muted">
              {{ i18n.priceKind(p.kind) }}@if (p.date) {, {{ i18n.age(p.date) }}}
              @if (!p.fresh) { · <span class="font-medium text-warn">{{ i18n.t('oldPrice') }}</span> }
            </p>
            @if (p.check; as check) {
              <p class="text-sm" [class.text-muted]="check === 'agree'" [class.text-warn]="check === 'differ'">
                {{ check === 'agree' ? '✓ ' : '' }}{{ i18n.t(check) }}
              </p>
            }
          } @else {
            <p class="mt-3 text-xl text-muted">{{ i18n.t('noPrice') }}</p>
          }
          @if (gas(); as g) {
            <p class="mt-2 font-medium" [class.text-danger]="!g.available" [class.text-brand]="g.available">
              {{ i18n.t(g.available ? 'gasYes' : 'gasNo') }} <bdi>{{ g.date }}</bdi>
            </p>
          }
          <div class="mt-4 grid grid-cols-2 gap-2">
            <a class="btn btn-main" [href]="waze(s)" target="_blank" rel="noopener"><app-icon name="go" />Waze</a>
            <a class="btn btn-soft" [href]="google(s)" target="_blank" rel="noopener"><app-icon name="map" />Google Maps</a>
          </div>
        </section>

        <section class="panel">
          @if (prices().length) {
            <h2 class="font-medium">{{ i18n.t('pricesTitle') }}</h2>
            <ul class="mb-4 mt-1 divide-y divide-line">
              @for (p of prices(); track p.source + p.kind) {
                <li class="flex items-center gap-3 py-2">
                  <div class="me-auto min-w-0">
                    <p>{{ i18n.priceKind(p.kind) }}</p>
                    <p class="text-sm text-muted">
                      @if (links[p.source]; as link) {
                        <a class="underline" [href]="link" target="_blank" rel="noopener">{{ i18n.sourceName(p.source) }}</a>
                      } @else { {{ i18n.sourceName(p.source) }} }
                      @if (p.date) { · {{ p.date }} }
                    </p>
                  </div>
                  <bdi class="whitespace-nowrap text-lg font-semibold">{{ text(p) }} ₪</bdi>
                </li>
              }
            </ul>
          }
          <form (submit)="report($event, s, amount.valueAsNumber)">
            <label class="font-medium" for="amount">{{ i18n.t('report') }}</label>
            <p class="mb-2 text-sm text-muted" id="amount-hint">{{ i18n.t('reportHint') }}</p>
            <div class="flex gap-2">
              <input id="amount" #amount class="field max-w-36" type="number" inputmode="decimal" min="1" max="15" step="0.01"
                required aria-describedby="amount-hint" />
              <button class="btn btn-soft" [disabled]="saving()">{{ i18n.t('save') }}</button>
            </div>
            @if (reported(); as r) {
              <p class="mt-2" role="status" [class.text-danger]="r === 'saveFailed'">{{ i18n.t(r) }}</p>
            }
          </form>
        </section>

        @if (s.status) {
          <p class="flex gap-2 rounded-2xl border border-danger bg-card p-4 font-medium text-danger" role="alert">
            <app-icon name="warn" />{{ i18n.statusText(s.status) }}
          </p>
        }
        @if (s.location_verified === false) {
          <div class="flex gap-2 rounded-2xl bg-warn-soft p-4 text-warn">
            <app-icon name="warn" />
            <p><strong class="block font-semibold">{{ i18n.t('approximate') }}</strong>{{ i18n.t('approximateHint') }}</p>
          </div>
        }

        <section class="panel">
          <dl class="space-y-3">
            @if (s.address) {
              <div>
                <dt class="text-sm text-muted">{{ i18n.t('address') }}</dt>
                <dd dir="auto">{{ s.address }}</dd>
              </div>
            }
            @if (s.phone) {
              <div>
                <dt class="text-sm text-muted">{{ i18n.t('phone') }}</dt>
                <dd><a class="inline-flex min-h-11 items-center text-brand underline" dir="ltr" [href]="'tel:' + s.phone">{{ s.phone }}</a></dd>
              </div>
            }
            @if (s.hours_week || s.hours_friday || s.hours_saturday) {
              <div>
                <dt class="text-sm text-muted">{{ i18n.t('hours') }}</dt>
                @if (s.hours_week) { <dd>{{ i18n.t('weekdays') }}: <bdi>{{ s.hours_week }}</bdi></dd> }
                @if (s.hours_friday) { <dd>{{ i18n.t('friday') }}: <bdi>{{ s.hours_friday }}</bdi></dd> }
                @if (s.hours_saturday) { <dd>{{ i18n.t('saturday') }}: <bdi>{{ s.hours_saturday }}</bdi></dd> }
              </div>
            }
          </dl>
          <p class="text-sm text-muted" [class.mt-3]="s.address || s.phone">{{ i18n.t('callFirst') }}</p>
        </section>

        <form class="panel space-y-2" (submit)="saveNote($event, s)">
          <label class="font-medium" for="note">{{ i18n.t('note') }}</label>
          <textarea id="note" class="field min-h-24" maxlength="2000" dir="auto" #box [value]="note()"
            (input)="note.set(box.value); result.set(null)" [placeholder]="i18n.t('noteHint')"></textarea>
          <div class="flex items-center gap-3">
            <button class="btn btn-soft" [disabled]="saving() || note() === (s.comment ?? '')">
              {{ i18n.t(saving() ? 'saving' : 'save') }}
            </button>
            @if (result(); as r) {
              <p role="status" [class.text-danger]="r === 'saveFailed'">{{ i18n.t(r) }}</p>
            }
          </div>
        </form>
      </app-page>
    } @else {
      <app-page [heading]="i18n.t(stations.state() === 'loading' ? 'loading' : stations.state() === 'failed' ? 'loadFailed' : 'notFound')">
        @if (stations.state() === 'failed') {
          <button type="button" class="btn btn-main" (click)="stations.load()">{{ i18n.t('retry') }}</button>
        }
      </app-page>
    }
  `,
})
export class StationDetailComponent {
  readonly name = input.required<string>();
  protected readonly i18n = inject(I18nService);
  protected readonly stations = inject(StationService);
  private readonly location = inject(LocationService);

  protected readonly station = computed(() => this.stations.find(this.name()));
  protected readonly note = linkedSignal(() => this.station()?.comment ?? '');
  protected readonly saving = signal(false);
  protected readonly result = signal<'saved' | 'saveFailed' | null>(null);
  protected readonly waze = wazeLink;
  protected readonly google = googleLink;
  protected readonly text = priceText;
  protected readonly links = SOURCE_LINKS;
  protected readonly reported = signal<'saved' | 'saveFailed' | null>(null);
  protected readonly prices = computed(() => {
    const station = this.station();
    return station ? allPrices(station, new Date()) : [];
  });
  protected readonly gas = computed(() => {
    const station = this.station();
    return station ? gasReport(station, new Date()) : null;
  });
  protected readonly price = computed(() => {
    const station = this.station();
    return station ? shownPrice(station, new Date()) : null;
  });
  protected readonly distance = computed(() => {
    const me = this.location.position();
    const station = this.station();
    return me && station ? this.i18n.distance(distanceKm(me, station)) : null;
  });

  protected async report(event: Event, station: LPGStation, price: number): Promise<void> {
    event.preventDefault();
    this.saving.set(true);
    try {
      const last_updated = formatDate(new Date());
      await this.stations.update(station.name, { ...station, price_ils: price, last_updated });
      this.reported.set('saved');
      (event.target as HTMLFormElement).reset();
    } catch {
      this.reported.set('saveFailed');
    } finally {
      this.saving.set(false);
    }
  }

  protected async saveNote(event: Event, station: LPGStation): Promise<void> {
    event.preventDefault();
    this.saving.set(true);
    try {
      await this.stations.update(station.name, { ...station, comment: this.note() });
      this.result.set('saved');
    } catch {
      this.result.set('saveFailed');
    } finally {
      this.saving.set(false);
    }
  }
}
