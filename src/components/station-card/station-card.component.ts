import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../../services/i18n.service';
import { LocationService } from '../../services/location.service';
import { IconComponent } from '../../shared/icon.component';
import { distanceKm, gasReport, priceText, shownPrice, wazeLink } from '../../shared/station-utils.ts';
import { LPGStation } from '../../types.ts';

@Component({
  selector: 'app-station-card',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let s = station();
    <article class="relative flex gap-3 rounded-2xl border border-line bg-card p-4 hover:border-brand">
      <div class="min-w-0 flex-1">
        <h2 class="font-semibold leading-snug">
          <a [routerLink]="['/station', s.name]" class="after:absolute after:inset-0 after:rounded-2xl">
            <bdi>{{ i18n.stationName(s) }}</bdi>
          </a>
        </h2>
        <p class="mt-0.5 text-sm text-muted">
          @if (distance(); as d) { <span class="font-medium text-ink">{{ d }}</span> · }
          <bdi>{{ i18n.cityName(s) }}</bdi>
        </p>
        <p class="mt-2">
          @if (price(); as p) {
            <span class="text-lg font-semibold" [class.text-brand]="p.fresh && p.kind === 'pump'" [class.text-muted]="!p.fresh">
              <bdi>{{ text(p) }} ₪</bdi>
            </span>
            <span class="ms-1.5 text-sm text-muted">
              {{ p.kind === 'pump' ? i18n.age(p.date) : i18n.priceKind(p.kind) }}
            </span>
          } @else {
            <span class="text-sm text-muted">{{ i18n.t('noPrice') }}</span>
          }
        </p>
        @if (price()?.check; as check) {
          <p class="text-sm" [class.text-muted]="check === 'agree'" [class.text-warn]="check === 'differ'">
            {{ check === 'agree' ? '✓ ' : '' }}{{ i18n.t(check) }}
          </p>
        }
        @if (noGas(); as date) { <p class="mt-1 text-sm font-medium text-danger">{{ i18n.t('gasNo') }} <bdi>{{ date }}</bdi></p> }
        @if (s.status) {
          <p class="mt-1 text-sm font-medium text-danger">{{ i18n.statusText(s.status) }}</p>
        } @else if (s.location_verified === false) {
          <p class="mt-1 text-sm text-warn">{{ i18n.t('approximate') }}</p>
        }
      </div>
      <a [href]="waze()" target="_blank" rel="noopener" class="btn btn-main relative self-center"
        [attr.aria-label]="i18n.t('navigate') + ': ' + i18n.stationName(s)">
        <app-icon name="go" />{{ i18n.t('navigate') }}
      </a>
    </article>
  `,
})
export class StationCardComponent {
  readonly station = input.required<LPGStation>();
  protected readonly i18n = inject(I18nService);
  private readonly location = inject(LocationService);
  protected readonly price = computed(() => shownPrice(this.station(), new Date()));
  protected readonly text = priceText;
  protected readonly noGas = computed(() => {
    const report = gasReport(this.station(), new Date());
    return report && !report.available ? report.date : null;
  });
  protected readonly waze = computed(() => wazeLink(this.station()));
  protected readonly distance = computed(() => {
    const me = this.location.position();
    return me && this.i18n.distance(distanceKm(me, this.station()));
  });
}
