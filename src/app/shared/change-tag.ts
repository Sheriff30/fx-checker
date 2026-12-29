import { Component, computed, input } from '@angular/core';

import { signed } from '@/core/fx';

/** Up or down, by how much. The arrow and the sign say it too, for whoever can't tell the colours apart. */
@Component({
  selector: 'app-change',
  template: `<bdi dir="ltr">{{ text() }}</bdi>`,
  host: { class: 'change', '[class.is-up]': 'way() > 0', '[class.is-down]': 'way() < 0' },
})
export class ChangeTag {
  readonly percent = input.required<number>();
  /** Nothing, where it is too small to be written. */
  protected readonly way = computed(() => (Math.abs(this.percent()) < 0.005 ? 0 : Math.sign(this.percent())));
  protected readonly text = computed(() => `${['▼ ', '', '▲ '][this.way() + 1]}${signed(this.percent(), 2)}%`);
}
