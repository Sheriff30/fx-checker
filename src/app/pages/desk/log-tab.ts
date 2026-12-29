import { Component, computed, inject } from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { FormatsService } from '@/core/formats.service';
import { asAmount, asRate, type Logged, rateOf, toCsv } from '@/core/fx';
import { ChangeTag } from '@/shared/change-tag';
import { DialogService } from '@/ui';

@Component({
  selector: 'app-log-tab',
  imports: [ChangeTag, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (rows().length) {
        <section class="panel" aria-labelledby="log-title">
          <header>
            <h2 id="log-title">{{ t('log.title') }}</h2>
            <div>
              <p>{{ t('log.count', { count: rows().length }) }}</p>
              <button type="button" class="small-btn" (click)="handleDownload()">CSV</button>
              <button type="button" class="small-btn" (click)="handleClear()">{{ t('log.clear') }}</button>
            </div>
          </header>
          <ul class="rows">
            @for (row of rows(); track row.entry.id) {
              <li class="row is-log">
                <time [attr.datetime]="row.entry.at" [title]="formats.date(row.entry.at, 'moment')">{{
                  t(row.ago.key, { n: row.ago.n })
                }}</time>
                <p class="row-pair" dir="ltr">
                  {{ row.entry.base }}<span class="glyph is-arrow" aria-hidden="true"></span>{{ row.entry.quote }}
                </p>
                <p class="row-amounts" dir="ltr">
                  <span>{{ row.sent }}</span> <strong>{{ row.got }}</strong>
                </p>
                <p class="row-today">
                  {{ t('log.today') }} <bdi dir="ltr">{{ row.today }}</bdi> <app-change [percent]="row.change" />
                </p>
                <button
                  type="button"
                  class="square"
                  [attr.aria-label]="t('log.remove', { pair: row.entry.base + '/' + row.entry.quote })"
                  (click)="desk.forget([row.entry])"
                >
                  <span class="glyph is-delete" aria-hidden="true"></span>
                </button>
              </li>
            }
          </ul>
        </section>
      } @else {
        <div class="nothing">
          <h2>{{ t('log.none') }}</h2>
          <p>{{ t('log.noneText') }}</p>
        </div>
      }
    </ng-container>
  `,
})
export class LogTab {
  private readonly dialogs = inject(DialogService);
  private readonly transloco = inject(TranslocoService);
  protected readonly formats = inject(FormatsService);
  protected readonly desk = inject(DeskService);
  /** Each with what the same money would bring today: whether it was a good day for it. */
  protected readonly rows = computed(() => {
    const market = this.desk.market();
    return this.desk.log().map((entry) => {
      const rate = (market && rateOf(market, entry)) ?? entry.rate;
      return {
        entry,
        ago: this.ago(entry.at),
        sent: asAmount(entry.amount),
        got: asAmount(entry.amount * entry.rate),
        today: asAmount(entry.amount * rate),
        change: (rate / entry.rate - 1) * 100,
      };
    });
  });

  protected handleClear(): void {
    this.dialogs.confirm({
      title: this.transloco.translate('log.clearTitle'),
      text: this.transloco.translate('log.clearText'),
      action: this.transloco.translate('log.clear'),
      onConfirm: () => this.desk.forget(this.desk.log()),
    });
  }

  protected handleDownload(): void {
    const columns = ['when', 'from', 'to', 'amount', 'rate', 'received'].map((name) =>
      this.transloco.translate(`file.${name}`),
    );
    const rows = this.desk
      .log()
      .map(({ at, base, quote, amount, rate }) => [
        at,
        base,
        quote,
        String(amount),
        asRate(rate),
        (amount * rate).toFixed(2),
      ]);
    // The mark at the start is how Excel knows it is UTF-8.
    const url = URL.createObjectURL(new Blob([`\uFEFF${toCsv([columns, ...rows])}`], { type: 'text/csv' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'fx-log.csv' });
    link.click();
    URL.revokeObjectURL(url);
  }

  private ago(at: Logged['at']): { key: string; n: number | string } {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60_000));
    if (minutes < 1) return { key: 'ago.now', n: 0 };
    if (minutes < 60) return { key: 'ago.minutes', n: minutes };
    if (minutes < 60 * 24) return { key: 'ago.hours', n: Math.floor(minutes / 60) };
    return { key: 'ago.day', n: this.formats.date(at, 'day') };
  }
}
