import { computed, inject, Service } from '@angular/core';

import { LanguageService } from './language.service';

/** What a currency is called, in the language being read. The browser knows them all. */
@Service()
export class NamesService {
  private readonly languages = inject(LanguageService);
  private readonly names = computed(() => new Intl.DisplayNames(this.languages.language(), { type: 'currency' }));

  of(code: string): string {
    return this.names().of(code) ?? code;
  }
}
