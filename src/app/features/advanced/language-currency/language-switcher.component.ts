import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';

@Component({
  selector: 'app-language-switcher',
  template:
    '<label>Language <select #language [value]="i18n.language()" (change)="i18n.language.set(language.value === \'ar\' ? \'ar\' : \'en\')"><option value="en">English</option><option value="ar">العربية</option></select></label>',
})
export class LanguageSwitcher {
  readonly i18n = inject(I18nService);
}
