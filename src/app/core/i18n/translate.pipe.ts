import { Pipe, inject } from '@angular/core';
import { I18nService } from './i18n.service';

@Pipe({ name: 'translate', pure: false })
export class TranslatePipe {
  private readonly i18n = inject(I18nService);
  transform(key: string): string {
    return this.i18n.t(key);
  }
}
