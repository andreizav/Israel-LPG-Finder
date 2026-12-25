import { Injectable, signal } from '@angular/core';

import { Point } from '../types.ts';

@Injectable({ providedIn: 'root' })
export class LocationService {
  readonly position = signal<Point | null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);

  /** Asked only after a tap: a permission window on start is usually refused. */
  async locate(): Promise<Point | null> {
    if (this.busy()) return null;
    this.busy.set(true);
    this.failed.set(false);
    try {
      const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('unsupported'));
        // Android counts the time a person spends in the permission window as well.
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 30_000, maximumAge: 60_000 });
      });
      const point = { lat: coords.latitude, lng: coords.longitude };
      this.position.set(point);
      return point;
    } catch {
      this.failed.set(true);
      return null;
    } finally {
      this.busy.set(false);
    }
  }
}
