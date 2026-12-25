import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../../services/i18n.service';
import { LocationService } from '../../services/location.service';
import { StationService } from '../../services/station.service';
import { IconComponent } from '../../shared/icon.component';
import { PageComponent } from '../../shared/page.component';
import { distanceKm, googleLink, priceText, shownPrice, wazeLink } from '../../shared/station-utils.ts';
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
            <p class="mt-3 text-4xl font-semibold" [class.text-brand]="p.kind === 'station'" [class.text-muted]="p.kind === 'old'">
              <bdi>{{ text(p) }} ₪</bdi>
              <span class="text-base font-normal text-muted">{{ i18n.t('perLitre') }}</span>
            </p>
            @if (p.source) {
              <p class="mt-1 text-sm text-muted">
                <a class="text-brand underline" [href]="p.source" target="_blank" rel="noopener">{{
                  i18n.t(p.kind === 'max' ? 'chainMax' : 'chainList') }}</a>, {{ p.date }}. {{ i18n.t('chainHint') }}
              </p>
              @if (s.price_ils) {
                <p class="mt-1 text-sm text-muted">
                  {{ i18n.t('lastSeen') }}: <bdi>{{ s.price_ils.toFixed(2) }} ₪</bdi>
                  @if (s.last_updated) { ({{ s.last_updated }}) }
                </p>
              }
            } @else if (p.date) {
              <p class="mt-1 text-sm text-muted">
                {{ i18n.t('priceDate') }} {{ p.date }}
                @if (p.kind === 'old') { · <span class="font-medium text-warn">{{ i18n.t('oldPrice') }}</span> }
              </p>
            }
          } @else {
            <p class="mt-3 text-xl text-muted">{{ i18n.t('noPrice') }}</p>
          }
          <div class="mt-4 grid grid-cols-2 gap-2">
            <a class="btn btn-main" [href]="waze(s)" target="_blank" rel="noopener"><app-icon name="go" />Waze</a>
            <a class="btn btn-soft" [href]="google(s)" target="_blank" rel="noopener"><app-icon name="map" />Google Maps</a>
          </div>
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
  protected readonly price = computed(() => {
    const station = this.station();
    return station ? shownPrice(station, new Date()) : null;
  });
  protected readonly distance = computed(() => {
    const me = this.location.position();
    const station = this.station();
    return me && station ? this.i18n.distance(distanceKm(me, station)) : null;
  });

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
