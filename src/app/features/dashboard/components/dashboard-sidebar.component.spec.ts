import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { DashboardSidebarComponent } from './dashboard-sidebar.component';

function setup(unread = 0) {
  const logout = vi.fn().mockResolvedValue(undefined);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { logout } },
      { provide: NotificationService, useValue: { unread: signal(unread) } },
    ],
  });
  const fixture = TestBed.createComponent(DashboardSidebarComponent);
  fixture.componentRef.setInput('name', 'Lina');
  fixture.detectChanges();
  return { fixture, element: fixture.nativeElement as HTMLElement, logout };
}

describe('DashboardSidebarComponent', () => {
  it('shows the name, the account label and every customer link in two groups', () => {
    const { element } = setup();
    expect(element.querySelector('.workspace-name')?.textContent).toContain('Customer');
    expect(element.querySelector('.workspace-user')?.textContent).toContain('Lina');
    expect(element.querySelector('.avatar')?.textContent?.trim()).toBe('L');
    expect([...element.querySelectorAll('.group-label')].map((node) => node.textContent?.trim())).toEqual(['My activity', 'My account']);
    const labels = [...element.querySelectorAll('.nav .nav-label')].map((node) => node.textContent?.trim());
    expect(labels).toEqual(['Overview', 'My orders', 'My rentals', 'My bookings', 'My events', 'Wishlist', 'My profile', 'My addresses', 'My reviews']);
  });

  it('shows the unread number only when there are unread notifications', () => {
    expect(setup(0).element.querySelector('.dot')).toBeNull();
    TestBed.resetTestingModule();
    expect(setup(11).element.querySelector('.dot')?.textContent?.trim()).toBe('11');
  });

  it('logs out and goes to the home page', async () => {
    const { element, logout } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (element.querySelector('button.logout') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
