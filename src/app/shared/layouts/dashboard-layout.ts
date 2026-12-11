// OWNER: Wadea (wadea) — sidebar shell for /seller (company dashboard), /provider (service-provider dashboard) and /admin. Menu comes from nav.generated.ts.
// A floating rounded sidebar: it collapses to an icon rail on a wide screen and is an off-canvas drawer on a phone.
import { Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { VeloraLogoComponent } from '../ui/velora-logo.component';
import { iconForPath, SIDEBAR_ACTION_ICONS } from './nav-icons';
import { ADMIN_NAV, PROVIDER_NAV, SELLER_NAV } from './nav.generated';

/** What the sidebar shows for each area (app.routes.ts sets data: { area }). */
const AREAS = {
  seller: { title: 'Company dashboard', workspace: 'Seller dashboard', roleLabel: 'Company', menu: SELLER_NAV },
  provider: { title: 'Provider dashboard', workspace: 'Provider dashboard', roleLabel: 'Service provider', menu: PROVIDER_NAV },
  admin: { title: 'Admin', workspace: 'Admin', roleLabel: 'Administrator', menu: ADMIN_NAV },
};

/** The collapsed state is only a layout preference, so it is safe to keep on this device. */
export const SIDEBAR_COLLAPSED_KEY = 'velora.sidebar.collapsed';
/** Gap between a rail icon and its tooltip, in pixels. */
const TOOLTIP_GAP_PX = 12;

interface Tooltip {
  label: string;
  top: number;
  edge: number;
  isRtl: boolean;
}

function readCollapsedPreference(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveCollapsedPreference(isCollapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isCollapsed));
  } catch {
    // Private mode or blocked storage: the sidebar still works, it just forgets the choice.
  }
}

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, VeloraLogoComponent],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.scss',
  host: {
    '(document:keydown.escape)': 'closeDrawerFromKeyboard()',
  },
})
export class DashboardLayout implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly areaKey: keyof typeof AREAS = inject(ActivatedRoute).snapshot.data['area'] ?? 'seller';
  protected readonly area = AREAS[this.areaKey];
  protected readonly menu = this.area.menu;
  protected readonly userName = () => this.auth.profile()?.displayName ?? '';
  protected readonly userInitials = () => this.userName().split(' ').filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('');
  protected readonly icons = SIDEBAR_ACTION_ICONS;
  protected readonly unreadCount = this.notificationService.unread;
  protected readonly iconFor = iconForPath;

  protected readonly isCollapsed = signal(readCollapsedPreference());
  protected readonly isDrawerOpen = signal(false);
  protected readonly tooltip = signal<Tooltip | null>(null);
  private readonly drawerToggle = viewChild<ElementRef<HTMLButtonElement>>('drawerToggle');

  constructor() {
    this.router.events
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        // After the person picks a page, the phone drawer closes by itself.
        if (event instanceof NavigationEnd) this.isDrawerOpen.set(false);
      });
  }

  // The dashboards are for signed-in people only, so the sidebar can check for new notifications every 30 seconds.
  ngOnInit(): void {
    this.notificationService.startPolling();
  }

  ngOnDestroy(): void {
    this.notificationService.stopPolling();
  }

  protected toggleCollapsed(): void {
    const next = !this.isCollapsed();
    this.isCollapsed.set(next);
    this.tooltip.set(null);
    saveCollapsedPreference(next);
  }

  protected closeDrawerFromKeyboard(): void {
    if (!this.isDrawerOpen()) return;
    this.isDrawerOpen.set(false);
    this.drawerToggle()?.nativeElement.focus();
  }

  /** In the icon rail, hovering or focusing an icon shows its name next to it. The tooltip is drawn outside the sidebar so it is never clipped. */
  protected showTooltip(label: string, event: Event): void {
    if (!this.isCollapsed()) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const isRtl = document.documentElement.dir === 'rtl';
    const edge = isRtl ? window.innerWidth - box.left + TOOLTIP_GAP_PX : box.right + TOOLTIP_GAP_PX;
    this.tooltip.set({ label, top: box.top + box.height / 2, edge, isRtl });
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    // A dashboard page is private, so after logging out the person goes to the home page.
    await this.router.navigateByUrl('/');
  }
}
