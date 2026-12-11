import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { AiToolsPage } from './ai-tools.page';

function createPage(user: { isSignedIn: boolean; role: string | null }) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: signal(user.isSignedIn), role: signal(user.role) } }],
  });
  const fixture = TestBed.createComponent(AiToolsPage);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, text: () => root.textContent ?? '' };
}

describe('AiToolsPage', () => {
  it('shows the four groups and all 21 tools with an Open link to /ai/<slug>', () => {
    const { root, text } = createPage({ isSignedIn: false, role: null });
    expect(text()).toContain('Plan your event');
    expect(text()).toContain('Find and compare');
    expect(text()).toContain('Get help');
    expect(text()).toContain('For companies and providers');
    const links = Array.from(root.querySelectorAll('a.open')).map((link) => link.getAttribute('href'));
    expect(links).toHaveLength(21);
    expect(links).toContain('/ai/offer-comparison');
    expect(links).toContain('/ai/room-scanner');
  });

  it('tells a guest to log in for a login tool, and a customer that company tools are for companies', () => {
    const guest = createPage({ isSignedIn: false, role: null });
    expect(guest.text()).toContain('Log in to use it');
    expect(guest.text()).toContain('Log in with a company account to use it');
    TestBed.resetTestingModule();
    const customer = createPage({ isSignedIn: true, role: 'customer' });
    expect(customer.text()).not.toContain('Log in to use it');
    expect(customer.text()).toContain('For companies and providers');
    expect(customer.root.querySelectorAll('a.open')).toHaveLength(16);
    expect(customer.root.querySelectorAll('.unavailable')).toHaveLength(5);
  });

  it('shows no note on any tool for a company', () => {
    const { root } = createPage({ isSignedIn: true, role: 'company' });
    expect(root.querySelectorAll('.note')).toHaveLength(0);
  });

  it('filters the tools by what the user types and says when nothing matches', () => {
    const { fixture, root, text } = createPage({ isSignedIn: true, role: 'customer' });
    const input = root.querySelector('input[type="search"]') as HTMLInputElement;
    input.value = 'budget';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const found = Array.from(root.querySelectorAll('a.open')).map((link) => link.getAttribute('href'));
    expect(found).toContain('/ai/budget-planner');
    expect(found.length).toBeLessThan(21);

    input.value = 'zzzz-nothing';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('a.open')).toHaveLength(0);
    expect(text()).toContain('No tool matches');
  });
});
