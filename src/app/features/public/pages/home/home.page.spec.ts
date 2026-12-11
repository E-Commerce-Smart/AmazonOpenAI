import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { SiteContentRepository } from '@data/repositories/site-content.repository';
import { HomePage } from './home.page';

function createHomePage() {
  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (media: string) => ({
        matches: false,
        media,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => true,
      }) as MediaQueryList,
    });
  }

  const emptyRepository = { list: () => of([]) };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: I18nService, useValue: { language: () => 'en', t: (key: string) => key } },
      { provide: CategoriesRepository, useValue: emptyRepository },
      { provide: CompaniesRepository, useValue: emptyRepository },
      { provide: PackagesRepository, useValue: emptyRepository },
      { provide: ProductsRepository, useValue: emptyRepository },
      { provide: ReviewsRepository, useValue: emptyRepository },
      { provide: SiteContentRepository, useValue: emptyRepository },
    ],
  });

  const fixture = TestBed.createComponent(HomePage);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('HomePage hero', () => {
  it('shows one equipment button and keeps the event planning link', () => {
    const page = createHomePage();
    const primaryButton = page.querySelector('.hero-primary');

    expect(primaryButton?.textContent).toContain('Rent and shop equipment');
    expect(primaryButton?.getAttribute('href')).toBe('/products');
    expect(page.querySelector('.hero-secondary')).toBeNull();
    expect(page.querySelector('.search')).toBeNull();
    expect(page.querySelector('.hero-text-link')?.getAttribute('href')).toBe('/events/create');
  });

  it('plays the full-bleed hero video silently with a still fallback', () => {
    const page = createHomePage();
    const video = page.querySelector('.hero-video') as HTMLVideoElement;
    const source = video.querySelector('source');

    expect(source?.getAttribute('src')).toBe('/home/velora-hero.mp4');
    expect(video.getAttribute('poster')).toBe('/home/olive-grove-reception.webp');
    expect(video.hasAttribute('autoplay')).toBe(true);
    expect(video.hasAttribute('muted')).toBe(true);
    expect(video.hasAttribute('loop')).toBe(true);
    expect(video.hasAttribute('playsinline')).toBe(true);
  });
});
