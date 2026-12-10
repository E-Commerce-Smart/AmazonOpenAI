// OWNER: Wadea (wadea) — shell for all public/customer pages. Nav items come from nav.generated.ts.
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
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
import { CartCountService } from '@core/cart/cart-count.service';
import { NotificationBellComponent } from '@core/notifications';
// The one place the shared layout loads a feature: the support chat bubble on every page (Alaa's request). It is lazy, see @defer in the html.
import { CustomerSupportChatComponent } from '../../features/ai/customer-support/customer-support-chat.component';
import { PUBLIC_NAV } from './nav.generated';

const MAX_BADGE_NUMBER = 99;

interface SpaceLink {
  label: string;
  path: string;
}

/** Where a logged-in person finds their own pages (cart, orders...). Without this menu those pages had no link at all. */
const BUYER_LINKS: SpaceLink[] = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Cart', path: '/shop/cart' },
  { label: 'My orders', path: '/shop/orders' },
  { label: 'My rentals', path: '/rentals' },
  { label: 'My bookings', path: '/bookings' },
  { label: 'My events', path: '/events' },
  { label: 'Wishlist', path: '/products/wishlist' },
  { label: 'My profile', path: '/account/profile' },
];

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CustomerSupportChatComponent],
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
  protected readonly cartCount = inject(CartCountService).count;
  /** The badge shows up to 99; the screen-reader label always has the real number. */
  protected readonly cartBadge = computed(() => (this.cartCount() > MAX_BADGE_NUMBER ? `${MAX_BADGE_NUMBER}+` : String(this.cartCount())));
  protected readonly cartLabel = computed(() => (this.cartCount() > 0 ? `Shopping cart, ${this.cartCount()} items` : 'Shopping cart'));
  protected readonly menuOpen = signal(false);
  protected readonly isSpaceOpen = signal(false);
  /** The role decides the first link: sellers and admins also get their dashboard. */
  protected readonly spaceLinks = computed<SpaceLink[]>(() => {
    const role = this.auth.profile()?.role;
    if (role === 'admin') return [{ label: 'Admin dashboard', path: '/admin' }, ...BUYER_LINKS];
    if (role === 'company') return [{ label: 'Seller dashboard', path: '/seller' }, ...BUYER_LINKS];
    if (role === 'provider') return [{ label: 'Provider dashboard', path: '/provider' }, ...BUYER_LINKS];
    return BUYER_LINKS;
  });
  private readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>('menuToggle');

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationEnd || event instanceof NavigationSkipped) {
          this.menuOpen.set(false);
          this.isSpaceOpen.set(false);
        }
      });
  }

  protected closeMenuFromKeyboard(): void {
    this.isSpaceOpen.set(false);
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuToggle()?.nativeElement.focus();
  }
}
