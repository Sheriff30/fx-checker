import { Component, computed, inject } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { asRate, changeOf, pairOf, rateOf, TICKER } from '@/core/fx';
import { ChangeTag } from '@/shared/change-tag';

/** The pairs everybody asks about, going by. It is written twice, so that the end runs into the beginning. */
@Component({
  selector: 'app-market-ticker',
  imports: [ChangeTag, TranslocoDirective],
  template: `
    <section *transloco="let t" class="ticker" [attr.aria-label]="t('ticker')">
      <p class="ticker-name">{{ t('ticker') }}</p>
      <div class="ticker-line" dir="ltr">
        @for (copy of [0, 1]; track copy) {
          <ul [attr.aria-hidden]="copy === 1 || null">
            @for (row of rows(); track row.name) {
              <li>
                <span>{{ row.name }}</span> <strong>{{ row.rate }}</strong> <app-change [percent]="row.change" />
              </li>
            }
          </ul>
        }
      </div>
    </section>
  `,
})
export class MarketTicker {
  private readonly desk = inject(DeskService);
  protected readonly rows = computed(() => {
    const market = this.desk.market();
    if (!market) return [];
    return TICKER.flatMap((name) => {
      const rate = rateOf(market, pairOf(name));
      return rate ? [{ name, rate: asRate(rate), change: changeOf(market, pairOf(name)) }] : [];
    });
  });
}
