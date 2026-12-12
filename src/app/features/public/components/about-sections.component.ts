import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';

@Component({
  selector: 'app-about-sections',
  templateUrl: './about-sections.component.html',
  styleUrl: './about-sections.component.scss',
})
export class AboutSectionsComponent {
  readonly i18n = inject(I18nService);
}
