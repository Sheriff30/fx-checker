import { Component, computed, inject, linkedSignal, model, resource, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { DeskService } from '@/core/desk.service';
import { FormatsService } from '@/core/formats.service';
import { asRate, lineOf, type Point, type Range, RANGES, signed } from '@/core/fx';
import { RatesApi } from '@/core/rates.api';
import { ChangeTag } from '@/shared/change-tag';

export const WIDTH = 944;
export const HEIGHT = 272;

@Component({
  selector: 'app-history-tab',
  imports: [ChangeTag, TranslocoDirective],
  templateUrl: './history-tab.html',
})
export class HistoryTab {
  private readonly api = inject(RatesApi);
  private readonly formats = inject(FormatsService);
  protected readonly desk = inject(DeskService);
  readonly range = model.required<Range>();

  protected readonly ranges = Object.keys(RANGES) as Range[];
  protected readonly size = { width: WIDTH, height: HEIGHT };
  protected readonly found = resource({
    params: () => ({ pair: this.desk.pair(), range: this.range() }),
    loader: ({ params, abortSignal }) => this.api.history(params.pair, params.range, abortSignal),
  });
  /** The last line that arrived stays, faded, while the next one is on its way. */
  protected readonly points = linkedSignal<Point[] | undefined, Point[]>({
    source: () => (this.found.hasValue() ? this.found.value() : undefined),
    computation: (next, previous) => next ?? previous?.value ?? [],
  });
  protected readonly line = computed(() => lineOf(this.points(), WIDTH, HEIGHT));
  protected readonly stats = computed(() => {
    const points = this.points();
    const [open, last] = [points[0]?.rate ?? 0, points.at(-1)?.rate ?? 0];
    const digits = asRate(last).split('.')[1]?.length ?? 0;
    return {
      open: asRate(open),
      last: asRate(last),
      change: signed(last - open, digits),
      isUp: last > open,
      isDown: last < open,
      percent: open ? (last / open - 1) * 100 : 0,
    };
  });
  protected readonly scale = computed(() => {
    if (!this.points().length) return [];
    const { low, high } = this.line();
    return [high, (high + low) / 2, low].map(asRate);
  });
  protected readonly dates = computed(() => {
    const points = this.points();
    const count = Math.min(5, points.length);
    const shown = Array.from(
      { length: count },
      (_, index) => points[Math.round((index * (points.length - 1)) / Math.max(1, count - 1))]?.date ?? '',
    );
    return shown.map((date) => this.dayOf(date));
  });

  /** Where the pointer, or the arrow keys, are on the line. */
  protected readonly at = signal<number | null>(null);
  protected readonly spot = computed(() => {
    const at = this.at();
    const [point, place] = at === null ? [] : [this.points()[at], this.line().spots[at]];
    return point && place ? { ...place, text: `${asRate(point.rate)} · ${this.formats.date(point.date)}` } : null;
  });
  protected readonly note = computed(() => {
    const last = this.points().at(-1);
    return this.spot()?.text ?? (last ? `${asRate(last.rate)} · ${this.formats.date(last.date)}` : '');
  });

  protected handleMove(event: PointerEvent): void {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    this.at.set(this.within(Math.round(((event.clientX - box.left) / box.width) * (this.points().length - 1))));
  }

  protected handleKey(event: KeyboardEvent): void {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      PageDown: -10,
      PageUp: 10,
      Home: -Infinity,
      End: Infinity,
    };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    this.at.update((at) => this.within((at ?? this.points().length - 1) + step));
  }

  private within(at: number): number {
    return Math.min(this.points().length - 1, Math.max(0, at));
  }

  private dayOf(date: string): string {
    return this.range() === '5Y' ? this.formats.date(date, 'month') : this.formats.date(date, 'day');
  }
}
