import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../services/i18n.service';
import { IconComponent } from './icon.component';

/** Inner page: title bar with a way back, then one readable column. */
@Component({
  selector: 'app-page',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-10 border-b border-line bg-card pt-[env(safe-area-inset-top)]">
      <div class="mx-auto flex max-w-2xl items-center gap-1 p-2">
        <a [routerLink]="back()" class="btn-icon" [attr.aria-label]="i18n.t('back')">
          <app-icon name="back" class="rtl:-scale-x-100" />
        </a>
        <h1 class="me-auto truncate text-lg font-semibold"><bdi>{{ heading() }}</bdi></h1>
        <ng-content select="[action]" />
      </div>
    </header>
    <main class="mx-auto max-w-2xl space-y-3 p-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"><ng-content /></main>
  `,
})
export class PageComponent {
  readonly heading = input.required<string>();
  readonly back = input<string | string[]>('/');
  protected readonly i18n = inject(I18nService);
}
