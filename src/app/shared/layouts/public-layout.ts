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
import { VeloraLogoComponent } from '../ui/velora-logo.component';
import { AccountShellComponent } from './account-shell.component';
import { isAccountPath } from './account-paths';
import { HeaderPreferencesComponent } from './header-preferences.component';
// The one place the shared layout loads a feature: the support chat bubble on every page (Alaa's request). It is lazy, see @defer in the html.
import { CustomerSupportChatComponent } from '../../features/ai/customer-support/customer-support-chat.component';
import { PUBLIC_NAV } from './nav.generated';
import { SOCIAL_LINKS } from './social-links';

const MAX_BADGE_NUMBER = 99;
/** Scrolled more than this many pixels: the navbar becomes more solid. */
const SCROLLED_AFTER_PX = 24;

interface SpaceLink {
  label: string;
  path: string;
}

/** Where a logged-in person finds their own pages (cart, orders...). Without this menu those pages had no link at all. */
const BUYER_LINKS: SpaceLink[] = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'AI tools', path: '/ai' },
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
  imports: [
    RouterOutlet,
    AccountShellComponent,
    RouterLink,
    RouterLinkActive,
    CustomerSupportChatComponent,
    HeaderPreferencesComponent,
    NotificationBellComponent,
    VeloraLogoComponent,
  ],
  templateUrl: './public-layout.html',
  styleUrls: ['./public-layout.scss', './public-layout-footer.scss'],
  host: {
    '(document:keydown.escape)': 'closeMenuFromKeyboard()',
    '(document:keydown)': 'openSearchFromShortcut($event)',
    '(document:click)': 'closeSpaceMenuOnOutsideClick($event)',
    '(window:scroll)': 'updateScrolled()',
  },
})
export class PublicLayout {
  protected readonly auth = inject(AuthService);
  /** The navbar has its own "Plan an event" button, so the events link is not repeated in the row. */
  protected readonly nav = PUBLIC_NAV.filter((item) => item.path !== '/events');
  protected readonly marketplaceLinks = PUBLIC_NAV.filter(
    (item) => item.path !== '/' && item.path !== '/events',
  );
  protected readonly cartCount = inject(CartCountService).count;
  /** The badge shows up to 99; the screen-reader label always has the real number. */
  protected readonly cartBadge = computed(() => (this.cartCount() > MAX_BADGE_NUMBER ? `${MAX_BADGE_NUMBER}+` : String(this.cartCount())));
  protected readonly cartLabel = computed(() => (this.cartCount() > 0 ? `Shopping cart, ${this.cartCount()} items` : 'Shopping cart'));
  /** Only the social accounts that have a real address. */
  protected readonly socialLinks = SOCIAL_LINKS.filter((link) => link.url !== '');
  protected readonly year = new Date().getFullYear();
  protected readonly menuOpen = signal(false);
  protected readonly isScrolled = signal(false);
  /** On the home page the navbar floats over the hero picture; other pages start below it. */
  protected readonly isHome = signal(false);
  protected readonly firstLetter = computed(() => (this.auth.profile()?.displayName ?? 'A').trim().charAt(0).toUpperCase());
  protected readonly isSpaceOpen = signal(false);
  /** The customer's own pages (orders, rentals...) show the customer sidebar, so moving between them keeps the menu. */
  protected readonly isAccountPage = signal(false);
  protected readonly hasAccountSidebar = computed(
    () => this.isAccountPage() && this.auth.isAuthenticated() && this.auth.profile()?.role === 'customer',
  );
  protected readonly firstName = computed(() => this.auth.profile()?.displayName?.split(' ')[0] || 'there');
  /** The role decides the first link: sellers and admins also get their dashboard. */
  protected readonly spaceLinks = computed<SpaceLink[]>(() => {
    const role = this.auth.profile()?.role;
    if (role === 'admin') return [{ label: 'Admin dashboard', path: '/admin' }, ...BUYER_LINKS];
    if (role === 'company') return [{ label: 'Seller dashboard', path: '/seller' }, ...BUYER_LINKS];
    if (role === 'provider') return [{ label: 'Provider dashboard', path: '/provider' }, ...BUYER_LINKS];
    return BUYER_LINKS;
  });
  private readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>('menuToggle');

  private readonly router = inject(Router);

  constructor() {
    const router = this.router;
    this.isHome.set(isHomeUrl(router.url));
    this.isAccountPage.set(isAccountPath(router.url));
    this.updateScrolled();
    router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd || event instanceof NavigationSkipped) {
        this.menuOpen.set(false);
        this.isSpaceOpen.set(false);
        this.isHome.set(isHomeUrl(router.url));
        this.isAccountPage.set(isAccountPath(router.url));
      }
    });
  }

  protected updateScrolled(): void {
    this.isScrolled.set(window.scrollY > SCROLLED_AFTER_PX);
  }

  protected closeSpaceMenuOnOutsideClick(event: Event): void {
    if (this.isSpaceOpen() && !(event.target as Element | null)?.closest('.my-space')) {
      this.isSpaceOpen.set(false);
    }
  }

  protected async logout(): Promise<void> {
    this.menuOpen.set(false);
    this.isSpaceOpen.set(false);
    await this.auth.logout();
    // A private page (cart, orders, rentals) must not stay open after logging out.
    await this.router.navigateByUrl('/');
  }

  /** Ctrl+K (⌘K on a Mac) opens the search page, like the hint in the search box says. */
  protected openSearchFromShortcut(event: KeyboardEvent): void {
    const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (!isShortcut) return;
    event.preventDefault();
    void this.router.navigateByUrl('/products/search');
  }

  protected closeMenuFromKeyboard(): void {
    this.isSpaceOpen.set(false);
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuToggle()?.nativeElement.focus();
  }
}

/** "/", "/?x=1" and "/#top" are the home page. */
function isHomeUrl(url: string): boolean {
  return url.split(/[?#]/)[0] === '/';
}
