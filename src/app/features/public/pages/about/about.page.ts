import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { AboutSectionsComponent } from '../../components/about-sections.component';

@Component({
  selector: 'app-about',
  imports: [RouterLink, AboutSectionsComponent],
  templateUrl: './about.page.html',
  styleUrl: './about.page.scss',
})
export class AboutPage {
  readonly i18n = inject(I18nService);
}
