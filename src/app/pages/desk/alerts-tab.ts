import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { FormatsService } from '@/core/formats.service';
import { amountFrom, asRate, rateOf } from '@/core/fx';

@Component({
  selector: 'app-alerts-tab',
  imports: [TranslocoDirective],
  template: `
    <section *transloco="let t" class="panel" aria-labelledby="alerts-title">
      <header>
        <h2 id="alerts-title">{{ t('alerts.title') }}</h2>
        <p>{{ t('alerts.count', { count: rows().length }) }}</p>
      </header>
      <form class="alert-form" (submit)="$event.preventDefault(); handleAdd()">
        <label for="target">{{ t('alerts.when', { base: desk.pair().base }) }}</label>
        <span dir="ltr">
          <input
            #box
            id="target"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            maxlength="14"
            [value]="typed()"
            (input)="typed.set(box.value)"
            [attr.aria-invalid]="isWrong()"
            aria-describedby="target-note"
          />
          {{ desk.pair().quote }}
        </span>
        <button type="submit" class="btn">{{ t('alerts.add') }}</button>
        <p id="target-note" [attr.role]="isWrong() ? 'alert' : null">
          {{ t(isWrong() ? 'alerts.wrong' : 'alerts.note') }}
        </p>
      </form>
      @if (rows().length) {
        <ul class="rows">
          @for (row of rows(); track row.alert.id) {
            <li class="row is-pair is-alert" [class.is-reached]="row.alert.hitAt">
              <p class="row-pair" dir="ltr">
                {{ row.alert.base }}<span class="glyph is-arrow" aria-hidden="true"></span>{{ row.alert.quote }}
              </p>
              <p class="row-state">
                @if (row.alert.hitAt; as at) {
                  {{ t('alerts.hit', { day: formats.date(at, 'day') }) }}
                } @else {
                  {{ t(row.alert.isAbove ? 'alerts.up' : 'alerts.down', { percent: row.away }) }}
                }
              </p>
              <p class="row-value" dir="ltr">
                {{ row.target }}<small>{{ t('alerts.now', { rate: row.rate }) }}</small>
              </p>
              <button
                type="button"
                class="square"
                [attr.aria-label]="t('alerts.remove', { pair: row.alert.base + '/' + row.alert.quote })"
                (click)="desk.unwatch(row.alert)"
              >
                <span class="glyph is-delete" aria-hidden="true"></span>
              </button>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class AlertsTab {
  protected readonly desk = inject(DeskService);
  protected readonly formats = inject(FormatsService);
  /** Two percent better than today, until something else is typed. */
  protected readonly typed = linkedSignal(() => {
    const rate = this.desk.rate();
    return rate ? asRate(rate * 1.02).replaceAll(',', '') : '';
  });
  protected readonly isWrong = signal(false);
  protected readonly rows = computed(() => {
    const market = this.desk.market();
    return this.desk.alerts().map((alert) => {
      const rate = (market && rateOf(market, alert)) ?? alert.target;
      return {
        alert,
        target: asRate(alert.target),
        rate: asRate(rate),
        away: Math.abs((alert.target / rate - 1) * 100).toFixed(1),
      };
    });
  });

  protected handleAdd(): void {
    const target = amountFrom(this.typed());
    this.isWrong.set(!target || target === this.desk.rate());
    if (target && !this.isWrong()) this.desk.watch(target);
  }
}
