import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { amountFrom, isCode, type Range, RANGES } from '@/core/fx';

import { AlertsTab } from './alerts-tab';
import { CompareTab } from './compare-tab';
import { Converter } from './converter';
import { FavoritesTab } from './favorites-tab';
import { HistoryTab } from './history-tab';
import { LogTab } from './log-tab';

const TABS = ['history', 'compare', 'favorites', 'log', 'alerts'] as const;
type Tab = (typeof TABS)[number];
const PAUSE_MS = 400;

@Component({
  selector: 'app-desk',
  imports: [AlertsTab, CompareTab, Converter, FavoritesTab, HistoryTab, LogTab, TranslocoDirective],
  templateUrl: './desk.html',
  host: { '(document:keydown)': 'handleShortcut($event)' },
})
export class DeskPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly desk = inject(DeskService);
  protected readonly tabs = TABS;
  protected readonly tab = signal<Tab>('history');
  protected readonly range = signal<Range>('1M');
  protected readonly counts = computed<Partial<Record<Tab, number>>>(() =>
    this.desk.isKnown()
      ? {
          favorites: this.desk.pins().length,
          log: this.desk.log().length,
          alerts: this.desk.alerts().filter(({ hitAt }) => !hitAt).length,
        }
      : {},
  );

  constructor() {
    // A conversion has an address: it can be sent to somebody, and it opens as it was.
    const asked = this.route.snapshot.queryParamMap;
    const [from, to, amount] = [asked.get('from'), asked.get('to'), asked.get('amount')];
    if (isCode(from) && isCode(to) && from !== to) this.desk.pair.set({ base: from, quote: to });
    if (amount && amountFrom(amount))
      this.desk.typed.set(new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amountFrom(amount) ?? 0));
    this.tab.set(TABS.find((tab) => tab === asked.get('tab')) ?? 'history');
    const range = asked.get('range');
    if (range && range in RANGES) this.range.set(range as Range);

    effect((onCleanup) => {
      const { base, quote } = this.desk.pair();
      const queryParams = {
        from: base,
        to: quote,
        amount: this.desk.amount(),
        tab: this.tab() === 'history' ? null : this.tab(),
        range: this.range() === '1M' ? null : this.range(),
      };
      const waiting = setTimeout(
        () => void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true }),
        PAUSE_MS,
      );
      onCleanup(() => clearTimeout(waiting));
    });
  }

  protected handleTabKey(event: KeyboardEvent): void {
    const isRtl = document.documentElement.dir === 'rtl';
    const steps: Record<string, number> = { ArrowRight: isRtl ? -1 : 1, ArrowLeft: isRtl ? 1 : -1 };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(this.tab()) + step + TABS.length) % TABS.length] ?? 'history';
    this.tab.set(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  protected handleSelect(value: string): void {
    this.tab.set(TABS.find((tab) => tab === value) ?? 'history');
  }

  /** For whoever does this all day: S, F, L, and / for the amount. */
  protected handleShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      target.closest('input, select, textarea, [role=menu], [role=dialog]')
    )
      return;
    const actions: Record<string, () => void> = {
      s: () => this.desk.swap(),
      f: () => this.desk.toggle(this.desk.pair()),
      l: () => this.desk.record(),
      '/': () => document.querySelector<HTMLInputElement>('#amount')?.select(),
    };
    const action = actions[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action();
  }
}
