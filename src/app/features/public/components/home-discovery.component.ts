import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '@data/models/category.model';
import { HomeJourneyComponent } from './home-journey.component';

@Component({
  selector: 'app-home-discovery',
  imports: [RouterLink, HomeJourneyComponent],
  template: `
    <section class="marketplace" aria-labelledby="browse-title">
      <header class="market-heading">
        <div>
          <p class="eyebrow">EXPLORE WITH CONFIDENCE</p>
          <h2 id="browse-title">Find every piece for your event</h2>
          <p class="section-intro">Discover the spaces, people and equipment that make your plans come together.</p>
        </div>
        <a class="supplier-link" routerLink="/companies">Find trusted suppliers <span aria-hidden="true">↗</span></a>
      </header>
      <nav class="market-grid" aria-label="Marketplace categories">
        <a class="market-card equipment-card" routerLink="/products">
          <span class="tile-photo" aria-hidden="true"></span>
          <span class="tile-panel">
            <span class="tile-index">01</span>
            <span class="tile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M6 12V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v8M6 12h12l1 4H5l1-4ZM6 16v5m12-5v5"/>
              </svg>
            </span>
            <span class="tile-copy">
              <strong>Equipment</strong>
              <small>Shop or rent event essentials.</small>
            </span>
            <span class="tile-arrow" aria-hidden="true">→</span>
          </span>
        </a>
        <a class="market-card venues-card" routerLink="/venues">
          <span class="tile-photo" aria-hidden="true"></span>
          <span class="tile-panel">
            <span class="tile-index">02</span>
            <span class="tile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 0 1 14 0Z"/>
                <circle cx="12" cy="9" r="2.4"/>
              </svg>
            </span>
            <span class="tile-copy">
              <strong>Venues</strong>
              <small>Find a space that fits your gathering.</small>
            </span>
            <span class="tile-arrow" aria-hidden="true">→</span>
          </span>
        </a>
        <a class="market-card services-card" routerLink="/services">
          <span class="tile-photo" aria-hidden="true"></span>
          <span class="tile-panel">
            <span class="tile-index">03</span>
            <span class="tile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8"/>
                <path d="m12 9 3 3-3 3-3-3Z"/>
              </svg>
            </span>
            <span class="tile-copy">
              <strong>Services</strong>
              <small>Book trusted event professionals.</small>
            </span>
            <span class="tile-arrow" aria-hidden="true">→</span>
          </span>
        </a>
        <a class="market-card catering-card" routerLink="/catering">
          <span class="tile-photo" aria-hidden="true"></span>
          <span class="tile-panel">
            <span class="tile-index">04</span>
            <span class="tile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M3 19h18M2 16h20M4 16v-2a8 8 0 0 1 16 0v2m-8-10V4"/>
              </svg>
            </span>
            <span class="tile-copy">
              <strong>Catering</strong>
              <small>Explore menus and local caterers.</small>
            </span>
            <span class="tile-arrow" aria-hidden="true">→</span>
          </span>
        </a>
      </nav>
      @if (categories().length) {
        <nav class="chips" aria-label="Popular equipment categories">
          <span class="chips-label"><span class="ticker-dot" aria-hidden="true"></span> Popular categories</span>
          <div class="ticker-viewport">
            <div class="ticker-track" [class.paused]="tickerPaused()">
              @for (group of tickerCopies; track group) {
                <div class="ticker-group" [attr.aria-hidden]="group ? 'true' : null">
                  @for (repeat of tickerCopies; track repeat) {
                    <div class="ticker-links" [class.extra-links]="repeat > 0"
                      [attr.aria-hidden]="repeat ? 'true' : null">
                      @for (category of categories(); track category.id) {
                        <a routerLink="/products" [queryParams]="{ category: category.id }"
                          [attr.tabindex]="group || repeat ? -1 : null">
                          <span aria-hidden="true">✦</span>{{ category.name }}
                        </a>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </div>
          <button type="button" class="ticker-control" aria-label="Pause category ticker"
            [attr.aria-pressed]="tickerPaused()" (click)="tickerPaused.set(!tickerPaused())">
            <span aria-hidden="true">{{ tickerPaused() ? '▶' : 'Ⅱ' }}</span>
          </button>
        </nav>
      }
    </section>

    <app-home-journey />
  `,
  styleUrl: './home-discovery.component.scss',
})
export class HomeDiscoveryComponent {
  readonly categories = input<Category[]>([]);
  readonly tickerCopies = [0, 1];
  readonly tickerPaused = signal(false);
}
