import { Component, computed, inject } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { asRate, changeOf, rateOf } from '@/core/fx';
import { ChangeTag } from '@/shared/change-tag';

@Component({
  selector: 'app-favorites-tab',
  imports: [ChangeTag, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (rows().length) {
        <section class="panel" aria-labelledby="pins-title">
          <header>
            <h2 id="pins-title">{{ t('pins.title') }}</h2>
            <p>{{ t('pins.count', { count: rows().length }) }}</p>
          </header>
          <ul class="rows">
            @for (row of rows(); track row.name) {
              <li class="row is-pair">
                <button
                  type="button"
                  class="row-open"
                  [attr.aria-label]="t('pins.load', { pair: row.name })"
                  (click)="desk.pair.set(row.pair)"
                >
                  <span class="row-pair" dir="ltr"
                    >{{ row.pair.base }}<span class="glyph is-arrow" aria-hidden="true"></span
                    >{{ row.pair.quote }}</span
                  >
                  <span class="row-value" dir="ltr"
                    >{{ row.rate }}<small><app-change [percent]="row.change" /></small
                  ></span>
                </button>
                <button
                  type="button"
                  class="square is-on"
                  [attr.aria-label]="t('pins.unpin', { pair: row.name })"
                  (click)="desk.toggle(row.pair)"
                >
                  <span class="glyph is-star-filled" aria-hidden="true"></span>
                </button>
              </li>
            }
          </ul>
        </section>
      } @else {
        <div class="nothing">
          <h2>{{ t('pins.none') }}</h2>
          <p>{{ t('pins.noneText') }}</p>
        </div>
      }
    </ng-container>
  `,
})
export class FavoritesTab {
  protected readonly desk = inject(DeskService);
  protected readonly rows = computed(() => {
    const market = this.desk.market();
    return this.desk.pins().map((pair) => ({
      pair,
      name: `${pair.base}/${pair.quote}`,
      rate: asRate((market && rateOf(market, pair)) ?? 0),
      change: market ? changeOf(market, pair) : 0,
    }));
  });
}
