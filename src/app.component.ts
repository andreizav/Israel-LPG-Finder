import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { I18nService } from './services/i18n.service';
import { PwaService } from './services/pwa.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    @if (pwa.updateReady()) {
      <div role="status" class="fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-line bg-card p-2 ps-4 shadow-lg">
        <span class="me-auto">{{ i18n.t('updateReady') }}</span>
        <button type="button" class="btn btn-main" (click)="pwa.update()">{{ i18n.t('updateNow') }}</button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly pwa = inject(PwaService);
}
