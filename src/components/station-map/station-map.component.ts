import {
  afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input, model, signal,
  viewChild,
} from '@angular/core';
import L from 'leaflet';

import { I18nService } from '../../services/i18n.service';
import { LocationService } from '../../services/location.service';
import { createMap } from '../../shared/map';
import { gasReport, priceText, shownPrice } from '../../shared/station-utils.ts';
import { LPGStation } from '../../types.ts';

const LABELS_FROM_ZOOM = 10;

@Component({
  selector: 'app-station-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative isolate block h-full w-full' },
  template: `<div #box class="absolute inset-0" role="region" [attr.aria-label]="i18n.t('map')"></div>`,
})
export class StationMapComponent {
  readonly stations = input.required<LPGStation[]>();
  readonly selected = model<string | null>(null);

  protected readonly i18n = inject(I18nService);
  private readonly location = inject(LocationService);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly map = signal<L.Map | null>(null);
  private readonly pins = L.layerGroup();
  private readonly markers = new Map<string, L.Marker>();
  private me: L.Marker | null = null;
  private pending: { bounds: L.LatLngBounds; maxZoom: number } | null = null;

  constructor() {
    afterNextRender(() => {
      const map = createMap(this.box().nativeElement);
      this.pins.addTo(map);
      const zoomed = () => map.getContainer().classList.toggle('map-far', map.getZoom() < LABELS_FROM_ZOOM);
      map.on('zoomend', zoomed).on('click', () => this.selected.set(null));
      zoomed();
      // The box appears and changes size with the list/map switch.
      const observer = new ResizeObserver(() => {
        map.invalidateSize();
        this.fitPending(map);
      });
      observer.observe(this.box().nativeElement);
      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        map.remove();
      });
      this.map.set(map);
    });

    effect(() => {
      const map = this.map();
      const stations = this.stations();
      this.i18n.lang();
      if (map) this.draw(map, stations);
    });

    effect(() => {
      const name = this.selected();
      this.stations();
      if (!this.map()) return;
      this.markers.forEach((marker, key) => {
        marker.getElement()?.classList.toggle('selected', key === name);
        marker.setZIndexOffset(key === name ? 1000 : 0);
      });
    });

    effect(() => {
      const map = this.map();
      const point = this.location.position();
      if (!map || !point) return;
      this.me ??= L.marker(point, {
        icon: L.divIcon({ className: 'me-dot', iconSize: [18, 18] }),
        interactive: false,
        keyboard: false,
      }).addTo(map);
      this.me.setLatLng(point);
      this.pending = { bounds: L.latLngBounds([point, point]), maxZoom: 11 };
      this.fitPending(map);
    });
  }

  private readonly destroyRef = inject(DestroyRef);

  /** While the list covers the map, the map has no size and the right zoom cannot be counted. */
  private fitPending(map: L.Map): void {
    if (!this.pending || !map.getSize().x) return;
    const { bounds, maxZoom } = this.pending;
    this.pending = null;
    map.fitBounds(bounds, { padding: [30, 30], maxZoom });
  }

  private draw(map: L.Map, stations: LPGStation[]): void {
    const now = new Date();
    this.pins.clearLayers();
    this.markers.clear();
    for (const station of stations) {
      const price = shownPrice(station, now);
      const muted = !price?.fresh || !!station.status || gasReport(station, now)?.available === false;
      // Text only, no station names: this HTML is not escaped by Angular.
      const label = price ? priceText(price) : 'LPG';
      const marker = L.marker(station, {
        icon: L.divIcon({
          className: muted ? 'pin muted' : 'pin',
          html: `<span dir="ltr">${label}</span>`,
          iconSize: [64, 32],
          iconAnchor: [32, 26],
        }),
        title: this.i18n.stationName(station),
        alt: this.i18n.stationName(station),
      });
      marker.on('click', () => this.selected.set(station.name));
      this.pins.addLayer(marker);
      this.markers.set(station.name, marker);
    }
    if (stations.length && !this.location.position()) {
      this.pending = { bounds: L.latLngBounds(stations.map((s) => [s.lat, s.lng])), maxZoom: 13 };
      this.fitPending(map);
    }
  }
}
