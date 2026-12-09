// OWNER: Wadea (wadea) — shell for all public/customer pages. Nav items come from nav.generated.ts.
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationBellComponent } from '@core/notifications';
import { PUBLIC_NAV } from './nav.generated';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.scss',
  host: {
    '(document:keydown.escape)': 'closeMenuFromKeyboard()',
  },
})
export class PublicLayout {
  protected readonly auth = inject(AuthService);
  protected readonly nav = PUBLIC_NAV;
  protected readonly marketplaceLinks = PUBLIC_NAV.filter(
    (item) => item.path !== '/' && item.path !== '/events',
  );
  protected readonly menuOpen = signal(false);
  private readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>('menuToggle');

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationEnd || event instanceof NavigationSkipped) {
          this.menuOpen.set(false);
        }
      });
  }

  protected closeMenuFromKeyboard(): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuToggle()?.nativeElement.focus();
  }
}
