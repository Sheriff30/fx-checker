import { Component, computed, inject, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { asAmount, asRate } from '@/core/fx';
import { CurrencyPicker } from '@/shared/currency-picker';

const FEES = [0, 1, 2, 3, 5];

@Component({
  selector: 'app-converter',
  imports: [CurrencyPicker, TranslocoDirective],
  templateUrl: './converter.html',
})
export class Converter {
  protected readonly desk = inject(DeskService);
  protected readonly fees = FEES;
  protected readonly fee = signal(3);

  private readonly received = computed(() => {
    const [amount, rate] = [this.desk.amount(), this.desk.rate()];
    return amount && rate ? amount * rate : null;
  });
  protected readonly result = computed(() => asAmount(this.received() ?? 0).replace(/^0\.00$/, '0'));
  protected readonly rate = computed(() => asRate(this.desk.rate() ?? 0));
  /** Nobody gets the middle rate: a bank or a card keeps some percent of it. */
  protected readonly real = computed(() => {
    const received = this.received() ?? 0;
    const kept = (received * this.fee()) / 100;
    return { gets: asAmount(received - kept), less: asAmount(kept) };
  });
  protected readonly isReady = computed(() => this.received() !== null);

  protected handleTyped(text: string): void {
    this.desk.typed.set(text);
  }

  /** Commas go in once the typing is over: while it goes on they would only move the cursor. */
  protected handleLeft(): void {
    const amount = this.desk.amount();
    if (amount) this.desk.typed.set(new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount));
  }
}
