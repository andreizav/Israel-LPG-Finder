import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import L from 'leaflet';

import { I18nService, Phrase } from '../../services/i18n.service';
import { StationService } from '../../services/station.service';
import { createMap } from '../../shared/map';
import { PageComponent } from '../../shared/page.component';
import { formatDate } from '../../shared/station-utils.ts';
import { LPGStation, Point } from '../../types.ts';

const OUT_OF_ORDER = 'Temporarily out of order';
const text = (...validators: (typeof Validators.required)[]) =>
  new FormControl('', { nonNullable: true, validators });

@Component({
  selector: 'app-station-form',
  imports: [ReactiveFormsModule, PageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page [heading]="i18n.t(name() ? 'editTitle' : 'add')" [back]="backLink()">
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-3">
        <section class="panel grid gap-3 sm:grid-cols-2">
          @for (field of fields; track field.key) {
            <label class="block text-sm font-medium">
              {{ i18n.t(field.label) }}@if (field.required) { <span class="text-danger" aria-hidden="true"> *</span> }
              <input class="field mt-1 font-normal" dir="auto" [formControlName]="field.key" maxlength="200"
                [attr.list]="field.key === 'brand' ? 'brands' : null" [attr.aria-required]="field.required" />
            </label>
          }
          <label class="block text-sm font-medium">
            {{ i18n.t('priceField') }}
            <input class="field mt-1 font-normal" type="number" inputmode="decimal" min="0.01" max="30" step="0.01"
              formControlName="price_ils" />
          </label>
          <label class="flex min-h-11 items-center gap-3 self-end font-medium">
            <input type="checkbox" class="size-5 accent-brand" formControlName="works" />{{ i18n.t('works') }}
          </label>
          <datalist id="brands">
            @for (brand of stations.brands(); track brand) { <option [value]="brand"></option> }
          </datalist>
        </section>

        <section class="panel">
          <h2 class="font-medium">{{ i18n.t('place') }} <span class="text-danger" aria-hidden="true">*</span></h2>
          <p class="mb-2 text-sm text-muted">{{ i18n.t('placeHint') }}</p>
          <div #box class="isolate h-72 overflow-hidden rounded-xl border border-line"></div>
        </section>

        @if (error(); as message) {
          <p class="font-medium text-danger" role="alert">{{ i18n.t(message) }}</p>
        }
        <button class="btn btn-main w-full" [disabled]="busy()">{{ i18n.t(busy() ? 'saving' : 'save') }}</button>
      </form>

      @if (name()) {
        @if (asking()) {
          <div class="panel" role="alert">
            <p class="mb-3 font-medium">{{ i18n.t('removeAsk') }}</p>
            <div class="flex gap-2">
              <button type="button" class="btn btn-soft flex-1" (click)="asking.set(false)">{{ i18n.t('cancel') }}</button>
              <button type="button" class="btn flex-1 border border-danger text-danger" [disabled]="busy()" (click)="remove()">
                {{ i18n.t('removeYes') }}
              </button>
            </div>
          </div>
        } @else {
          <button type="button" class="btn w-full text-danger hover:bg-soft" (click)="asking.set(true)">
            {{ i18n.t('remove') }}
          </button>
        }
      }
    </app-page>
  `,
})
export class StationFormComponent {
  /** Present when an existing station is edited. */
  readonly name = input<string>();
  protected readonly i18n = inject(I18nService);
  protected readonly stations = inject(StationService);
  private readonly router = inject(Router);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');

  protected readonly fields: {
    key: 'name' | 'name_he' | 'brand' | 'city_he' | 'city_en' | 'address';
    label: Phrase;
    required?: boolean;
  }[] = [
    { key: 'name', label: 'name', required: true },
    { key: 'name_he', label: 'nameHe' },
    { key: 'brand', label: 'brand', required: true },
    { key: 'address', label: 'address' },
    { key: 'city_he', label: 'cityHe' },
    { key: 'city_en', label: 'cityEn' },
  ];
  protected readonly form = new FormGroup({
    name: text(Validators.required),
    name_he: text(),
    brand: text(Validators.required),
    address: text(),
    city_he: text(),
    city_en: text(),
    price_ils: new FormControl<number | null>(null, [Validators.min(0.01), Validators.max(30)]),
    works: new FormControl(true, { nonNullable: true }),
  });

  protected readonly busy = signal(false);
  protected readonly asking = signal(false);
  protected readonly error = signal<Phrase | null>(null);
  protected readonly backLink = computed(() => {
    const name = this.name();
    return name ? ['/station', name] : ['/'];
  });

  private readonly original = computed(() => {
    const name = this.name();
    return name ? this.stations.find(name) : undefined;
  });
  private point: Point | null = null;
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private filled = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    effect(() => {
      const element = this.box().nativeElement;
      const station = this.original();
      untracked(() => {
        if (!this.map) {
          this.map = createMap(element);
          this.map.on('click', (event) => this.setPoint(event.latlng));
          destroyRef.onDestroy(() => this.map?.remove());
        }
        // Filled once: a later refresh of the list must not erase typed text.
        if (station && !this.filled) {
          this.filled = true;
          this.form.setValue({
            name: station.name,
            name_he: station.name_he ?? '',
            brand: station.brand,
            address: station.address ?? '',
            city_he: station.city_he ?? '',
            city_en: station.city_en ?? '',
            price_ils: station.price_ils ?? null,
            works: !station.status,
          });
          this.setPoint(station);
          this.map.setView(station, 15);
        }
      });
    });
  }

  private setPoint(point: Point): void {
    this.point = { lat: +point.lat.toFixed(6), lng: +point.lng.toFixed(6) };
    if (this.marker) {
      this.marker.setLatLng(this.point);
      return;
    }
    const icon = L.divIcon({ className: 'pin selected', html: '<span>LPG</span>', iconSize: [48, 32], iconAnchor: [24, 26] });
    this.marker = L.marker(this.point, { icon, draggable: true }).addTo(this.map!);
    this.marker.on('dragend', () => this.setPoint(this.marker!.getLatLng()));
  }

  protected async save(): Promise<void> {
    const old = this.original();
    if (this.form.invalid || !this.point || (this.name() && !old)) {
      this.error.set('fillRequired');
      return;
    }
    const { works, ...values } = this.form.getRawValue();
    const priceChanged = values.price_ils !== (old?.price_ils ?? null);
    const moved = !old || old.lat !== this.point.lat || old.lng !== this.point.lng;
    const station: LPGStation = {
      ...old,
      ...values,
      ...this.point,
      name: values.name.trim(),
      status: works ? null : old?.status || OUT_OF_ORDER,
      // Only a new price gets today's date, otherwise an old price would look fresh.
      last_updated: priceChanged ? (values.price_ils ? formatDate(new Date()) : null) : (old?.last_updated ?? null),
      location_verified: moved ? true : old.location_verified,
    };
    this.busy.set(true);
    this.error.set(null);
    try {
      await (old ? this.stations.update(old.name, station) : this.stations.add(station));
      await this.router.navigate(['/station', station.name], { replaceUrl: true });
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse && error.status === 409 ? 'nameTaken' : 'saveFailed');
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    this.busy.set(true);
    try {
      await this.stations.remove(this.name()!);
      await this.router.navigate(['/']);
    } catch {
      this.error.set('saveFailed');
    } finally {
      this.busy.set(false);
    }
  }
}
