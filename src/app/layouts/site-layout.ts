import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { CODES } from '@/core/fx';
import { AccountMenu } from '@/shared/account-menu';
import { MadeBy } from '@/shared/made-by';

import { MarketTicker } from './market-ticker';

@Component({
  selector: 'app-site-layout',
  imports: [AccountMenu, MadeBy, MarketTicker, RouterLink, RouterOutlet, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <a
        href="#main"
        class="sr-only z-60 rounded-md bg-fg px-3 py-2 text-fg-inverse focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
        (click)="$event.preventDefault(); main.focus()"
      >
        {{ t('app.skip') }}
      </a>
      <header class="top">
        <a routerLink="/" class="logo" dir="ltr"><img src="favicon.svg" alt="" width="26" height="26" />FX_CHECKER</a>
        <p>{{ t('sources', { count: known() }) }}</p>
        <app-account-menu />
      </header>
      <app-market-ticker />
      <main #main id="main" tabindex="-1" class="outline-none"><router-outlet /></main>
      <footer class="foot">
        <app-made-by />
        <p>
          {{ t('credit') }}
          <a href="https://frankfurter.dev/" target="_blank" rel="noopener noreferrer" class="link">Frankfurter</a>
        </p>
      </footer>
    </ng-container>
  `,
})
export class SiteLayout {
  private readonly desk = inject(DeskService);
  /** How many there are rates for today. */
  protected readonly known = computed(() => {
    const market = this.desk.market();
    return market ? CODES.filter((code) => market.now[code]).length : CODES.length;
  });
}
