import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { Component, computed, type ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { CODES, POPULAR } from '@/core/fx';
import { NamesService } from '@/core/names.service';

let count = 0;

/** A button that opens a searchable list of currencies. The focus stays in the search; the arrows move through the list. */
@Component({
  selector: 'app-currency-picker',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, TranslocoDirective],
  templateUrl: './currency-picker.html',
})
export class CurrencyPicker {
  readonly code = input.required<string>();
  readonly label = input.required<string>();
  readonly picked = output<string>();

  protected readonly names = inject(NamesService);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  protected readonly id = `picker-${++count}`;
  protected readonly isOpen = signal(false);
  protected readonly search = signal('');
  protected readonly at = signal(0);
  protected readonly groups = computed(() => {
    const term = this.search().trim().toLowerCase();
    const found = CODES.filter(
      (code) => code.toLowerCase().includes(term) || this.names.of(code).toLowerCase().includes(term),
    );
    return [
      { key: 'picker.popular', codes: POPULAR.filter((code) => found.some((each) => each === code)) },
      { key: 'picker.others', codes: found.filter((code) => !POPULAR.includes(code)) },
    ].filter(({ codes }) => codes.length);
  });
  protected readonly flat = computed(() => this.groups().flatMap(({ codes }) => codes));

  protected handleOpen(): void {
    this.search.set('');
    this.at.set(Math.max(0, this.flat().indexOf(this.code())));
    this.isOpen.update((isOpen) => !isOpen);
  }

  /** The list is drawn: to the search, and to the one that is chosen now. */
  protected handleShown(): void {
    document.getElementById(`${this.id}-search`)?.focus();
    this.reveal();
  }

  protected handleSearch(term: string): void {
    this.search.set(term);
    this.at.set(0);
  }

  protected handleKey(event: KeyboardEvent): void {
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    const step = steps[event.key];
    const total = this.flat().length;
    if (step && total) {
      event.preventDefault();
      this.at.update((at) => (at + step + total) % total);
      this.reveal();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const code = this.flat()[this.at()];
      if (code) this.handlePick(code);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      this.close();
    }
  }

  protected handlePick(code: string): void {
    this.picked.emit(code);
    this.close();
  }

  protected close(): void {
    this.isOpen.set(false);
    this.button().nativeElement.focus();
  }

  private reveal(): void {
    setTimeout(() =>
      document.getElementById(`${this.id}-${this.flat()[this.at()]}`)?.scrollIntoView?.({ block: 'nearest' }),
    );
  }
}
