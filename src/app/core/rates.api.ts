import { Service } from '@angular/core';

import { CODES, dayBefore, type Market, type Pair, type Point, type Range, RANGES, type RateRow, toMarket } from './fx';

const API = 'https://api.frankfurter.dev/v2/rates';
const KEPT = 'fx.market';

/** Frankfurter: open data out of the reference rates of central banks. No key, and nothing to hide. */
@Service()
export class RatesApi {
  /** Today's rates. If they can't be had, the last ones this browser saw, and it says so. */
  async market(): Promise<Market> {
    try {
      // A week back: before a Monday, or a holiday, come days without rates.
      const market = toMarket(
        await this.ask({ base: 'USD', quotes: CODES.filter((code) => code !== 'USD').join(','), from: dayBefore(8) }),
      );
      if (!market) throw new Error('No rates at all');
      this.keep(market);
      return market;
    } catch (error) {
      const kept = this.kept();
      if (kept) return { ...kept, isOld: true };
      throw error;
    }
  }

  async history({ base, quote }: Pair, range: Range, signal?: AbortSignal): Promise<Point[]> {
    // A day is two of them: where it opened is where the last one closed.
    const from = dayBefore(range === '1D' ? 8 : RANGES[range]);
    const rows = await this.ask({ base, quotes: quote, from, ...(range === '5Y' && { group: 'week' }) }, signal);
    const points = rows.map(({ date, rate }) => ({ date, rate })).toSorted((a, b) => a.date.localeCompare(b.date));
    return range === '1D' ? points.slice(-2) : points;
  }

  private async ask(query: Record<string, string>, signal?: AbortSignal): Promise<RateRow[]> {
    const patience = AbortSignal.timeout(12_000);
    const response = await fetch(`${API}?${new URLSearchParams(query)}`, {
      signal: signal ? AbortSignal.any([signal, patience]) : patience,
    });
    if (!response.ok) throw new Error(`The rates service answered ${response.status}`);
    return response.json() as Promise<RateRow[]>;
  }

  private keep(market: Market): void {
    try {
      localStorage.setItem(KEPT, JSON.stringify(market));
    } catch {
      // Storage blocked: then there is nothing to fall back on.
    }
  }

  private kept(): Market | null {
    try {
      return JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Market | null;
    } catch {
      return null;
    }
  }
}
