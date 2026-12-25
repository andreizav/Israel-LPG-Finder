import { inject, Injectable, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

import { platform } from '../platform/platform';

/** Chromium only; not part of the standard DOM types. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'lpg.installDismissed';

@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly updates = inject(SwUpdate);
  private promptEvent: InstallPromptEvent | null = null;

  readonly installed = signal(
    platform.store || matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true),
  );
  /** The browser is ready to show its install window. */
  readonly canInstall = signal(false);
  readonly dismissed = signal(localStorage.getItem(DISMISSED_KEY) === '1');
  readonly updateReady = signal(false);

  constructor() {
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.promptEvent = event as InstallPromptEvent;
      this.canInstall.set(true);
    });
    addEventListener('appinstalled', () => {
      this.installed.set(true);
      this.canInstall.set(false);
    });
    if (!this.updates.isEnabled) return;
    this.updates.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') this.updateReady.set(true);
    });
    // An installed app is resumed far more often than it is started.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.updates.checkForUpdate().catch(() => undefined);
    });
  }

  async install(): Promise<void> {
    const event = this.promptEvent;
    if (!event) return;
    this.promptEvent = null; // The browser allows one use.
    this.canInstall.set(false);
    await event.prompt();
  }

  dismiss(): void {
    localStorage.setItem(DISMISSED_KEY, '1');
    this.dismissed.set(true);
  }

  update(): void {
    location.reload();
  }
}
