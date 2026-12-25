import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const PATHS = {
  search: 'M21 21l-5-5m2-6a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  data: 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14',
  list: 'M4 6h16M4 12h16M4 18h16',
  map: 'M9 20l-6-3V4l6 3 6-3 6 3v13l-6-3-6 3zM9 7v13M15 4v13',
  locate: 'M12 3v3m0 12v3M3 12h3m12 0h3M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z',
  go: 'M21 3L3 10.5l7.5 3L13.5 21 21 3z',
  refresh: 'M20 11a8 8 0 1 0-.7 4M20 5v6h-6',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z',
  warn: 'M12 9v4m0 4h.01M10.3 4L2.6 17.5A2 2 0 0 0 4.3 20.500h15.400a2 2 0 0 0 1.700-3L13.700 4a2 2 0 0 0-3.400 0z',
} as const;

@Component({
  selector: 'app-icon',
  template: `
    <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="path()" /></svg>
  `,
  host: { class: 'inline-flex shrink-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  readonly name = input.required<keyof typeof PATHS>();
  protected readonly path = computed(() => PATHS[this.name()]);
}
