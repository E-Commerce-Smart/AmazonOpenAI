import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { I18nService } from '@core/i18n/i18n.service';
import { SiteContentRepository } from '@data/repositories/site-content.repository';

@Component({
  selector: 'app-about',
  imports: [RouterLink, DataStateComponent],
  templateUrl: './about.page.html',
  styleUrl: './about.page.scss',
})
export class AboutPage {
  readonly i18n = inject(I18nService);
  private readonly contentRepository = inject(SiteContentRepository);
  readonly content = signal<Awaited<ReturnType<typeof this.loadcontent>>>([]);
  readonly contentState = signal({ loading: true, error: '' });
  private async loadcontent() {
    const rows = await firstValueFrom(this.contentRepository.list());
    return rows
      .filter((row) => row.isActive && row.kind === 'page' && row.key.startsWith('about'))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }
  async refreshcontent() {
    this.contentState.set({ loading: true, error: '' });
    try {
      this.content.set(await this.loadcontent());
      this.contentState.set({ loading: false, error: '' });
    } catch {
      this.contentState.set({ loading: false, error: 'Unable to load content. Please try again.' });
    }
  }
  readonly localized = computed(() =>
    this.content().filter((row) => row.locale === this.i18n.language()),
  );
  constructor() {
    void this.refreshcontent();
  }
}
