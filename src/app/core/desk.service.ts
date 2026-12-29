import { computed, effect, inject, resource, Service, signal, untracked } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { type Desk, DeskApi } from './desk.api';
import { type Alert, amountFrom, asRate, isReached, isSame, type Logged, type Pair, rateOf } from './fx';
import { RatesApi } from './rates.api';
import { ToastService } from './toast.service';

/** The rates, what is being converted, and what this person keeps. The whole app is one desk, so there is one of these. */
@Service()
export class DeskService {
  private readonly ratesApi = inject(RatesApi);
  private readonly api = inject(DeskApi);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  private readonly rates = resource({ loader: () => this.ratesApi.market() });
  readonly market = computed(() => (this.rates.hasValue() ? this.rates.value() : undefined));
  readonly hasFailed = computed(() => this.rates.status() === 'error');

  readonly pair = signal<Pair>({ base: 'USD', quote: 'EUR' });
  readonly typed = signal('1,000');
  readonly amount = computed(() => amountFrom(this.typed()));
  readonly rate = computed(() => {
    const market = this.market();
    return market ? rateOf(market, this.pair()) : null;
  });

  private readonly kept = signal<Desk | undefined>(undefined);
  readonly pins = computed(() => this.kept()?.pins ?? []);
  readonly log = computed(() => this.kept()?.log ?? []);
  readonly alerts = computed(() => this.kept()?.alerts ?? []);
  readonly isKnown = computed(() => this.kept() !== undefined);
  readonly isPinned = computed(() => this.has(this.pair()));
  private isAsked = false;

  constructor() {
    effect(() => {
      const market = this.market();
      if (market) untracked(() => void this.open(market.now));
    });
  }

  reload(): void {
    this.rates.reload();
  }

  has(pair: Pair): boolean {
    return this.pins().some((pin) => isSame(pin, pair));
  }

  swap(): void {
    this.pair.update(({ base, quote }) => ({ base: quote, quote: base }));
  }

  /** Choosing the currency that is on the other side turns the two around. */
  choose(side: 'base' | 'quote', code: string): void {
    const pair = this.pair();
    const other = side === 'base' ? 'quote' : 'base';
    if (pair[other] === code) this.swap();
    else this.pair.set({ ...pair, [side]: code });
  }

  toggle({ base, quote }: Pair): void {
    const pair = { base, quote };
    if (this.has(pair))
      void this.change(
        (desk) => ({ ...desk, pins: desk.pins.filter((pin) => !isSame(pin, pair)) }),
        () => this.api.unpin(pair),
      );
    else
      void this.change(
        (desk) => ({ ...desk, pins: [...desk.pins, pair] }),
        () => this.api.pin(pair),
      );
  }

  record(): void {
    const [amount, rate] = [this.amount(), this.rate()];
    if (!amount || !rate) return;
    const entry: Logged = { ...this.pair(), id: crypto.randomUUID(), amount, rate, at: new Date().toISOString() };
    void this.change(
      (desk) => ({ ...desk, log: [entry, ...desk.log] }),
      () => this.api.log(entry),
    );
    this.toasts.show(this.transloco.translate('log.done', { pair: `${entry.base}/${entry.quote}` }));
  }

  forget(entries: Logged[]): Promise<void> {
    const ids = entries.map(({ id }) => id);
    return this.change(
      (desk) => ({ ...desk, log: desk.log.filter(({ id }) => !ids.includes(id)) }),
      () => this.api.forget(ids),
    );
  }

  /** Waits for a rate from the side it is on now. */
  watch(target: number): void {
    const rate = this.rate();
    if (!rate) return;
    const alert: Alert = { ...this.pair(), id: crypto.randomUUID(), target, isAbove: target > rate, hitAt: null };
    void this.change(
      (desk) => ({ ...desk, alerts: [...desk.alerts, alert] }),
      () => this.api.watch(alert),
    );
  }

  unwatch({ id }: Alert): void {
    void this.change(
      (desk) => ({ ...desk, alerts: desk.alerts.filter((alert) => alert.id !== id) }),
      () => this.api.unwatch(id),
    );
  }

  /** Shown at once, taken back if it is refused. */
  private async change(next: (desk: Desk) => Desk, send: () => Promise<void>): Promise<void> {
    const before = this.kept();
    if (!before) return this.toasts.show(this.transloco.translate('failed'), 'danger');
    this.kept.set(next(before));
    try {
      await send();
    } catch {
      this.kept.set(before);
      this.toasts.show(this.transloco.translate('failed'), 'danger');
    }
  }

  private async open(now: Record<string, number>): Promise<void> {
    if (this.isAsked) return;
    this.isAsked = true;
    try {
      const desk = await this.api.read(now);
      this.kept.set(desk);
      this.look(desk.alerts);
    } catch {
      this.isAsked = false;
      this.toasts.show(this.transloco.translate('deskFailed'), 'danger');
    }
  }

  /** Rates come once a day, so it is enough to look when somebody comes. */
  private look(alerts: Alert[]): void {
    const market = this.market();
    if (!market) return;
    const hit = alerts.filter(
      (alert) => !alert.hitAt && isReached(alert, rateOf(market, alert) ?? (alert.isAbove ? 0 : Infinity)),
    );
    const [first] = hit;
    if (!first) return;
    const at = new Date().toISOString();
    const ids = hit.map(({ id }) => id);
    void this.change(
      (desk) => ({
        ...desk,
        alerts: desk.alerts.map((alert) => (ids.includes(alert.id) ? { ...alert, hitAt: at } : alert)),
      }),
      () => this.api.reached(ids, at),
    );
    this.toasts.show(
      this.transloco.translate('alerts.reached', {
        pair: `${first.base}/${first.quote}`,
        target: asRate(first.target),
      }),
    );
  }
}
