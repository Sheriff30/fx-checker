import { Component, computed, inject } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { asAmount, asRate, COMPARED, rateOf } from '@/core/fx';
import { NamesService } from '@/core/names.service';

@Component({
  selector: 'app-compare-tab',
  imports: [TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (rows().length) {
        <section class="panel" aria-labelledby="compare-title">
          <header>
            <h2 id="compare-title">
              <span>{{ t('compare.title') }}</span>
              <bdi>{{ t('compare.from', { amount: typed(), base: desk.pair().base }) }}</bdi>
            </h2>
            <p>{{ t('compare.count', { count: rows().length }) }}</p>
          </header>
          <ul class="rows">
            @for (row of rows(); track row.code) {
              <li class="row">
                <img [src]="'images/flags/' + row.code.toLowerCase() + '.webp'" alt="" width="24" height="24" />
                <p class="row-name">
                  {{ row.code }}<small>{{ names.of(row.code) }}</small>
                </p>
                <p class="row-value" dir="ltr">
                  {{ row.value }}<small>&#64; {{ row.rate }}</small>
                </p>
                <button
                  type="button"
                  class="square"
                  [class.is-on]="row.isPinned"
                  [attr.aria-pressed]="row.isPinned"
                  [attr.aria-label]="t('compare.pin', { pair: row.pair.base + '/' + row.pair.quote })"
                  (click)="desk.toggle(row.pair)"
                >
                  <span
                    class="glyph"
                    [class.is-star-filled]="row.isPinned"
                    [class.is-star]="!row.isPinned"
                    aria-hidden="true"
                  ></span>
                </button>
              </li>
            }
          </ul>
        </section>
      } @else {
        <div class="nothing">
          <h2>{{ t('compare.none') }}</h2>
          <p>{{ t('compare.noneText') }}</p>
        </div>
      }
    </ng-container>
  `,
})
export class CompareTab {
  protected readonly desk = inject(DeskService);
  protected readonly names = inject(NamesService);
  protected readonly typed = computed(() =>
    new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(this.desk.amount() ?? 0),
  );
  protected readonly rows = computed(() => {
    const [market, amount] = [this.desk.market(), this.desk.amount()];
    const { base, quote } = this.desk.pair();
    if (!market || !amount) return [];
    // The two in the converter are there already.
    return COMPARED.filter((code) => code !== base && code !== quote).flatMap((code) => {
      const pair = { base, quote: code };
      const rate = rateOf(market, pair);
      return rate
        ? [{ code, pair, value: asAmount(amount * rate), rate: asRate(rate), isPinned: this.desk.has(pair) }]
        : [];
    });
  });
}
