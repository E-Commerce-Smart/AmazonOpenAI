// Tests of AI #14 Customer Support.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { SiteContent } from '@data/models/site-content.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { SiteContentRepository } from '@data/repositories/site-content.repository';
import { cleanLink, faqEntries, statusLines } from './customer-support.logic';
import { CustomerSupportChatComponent } from './customer-support-chat.component';
import { CustomerSupportPage } from './customer-support.page';
import { customerSupportPrompt } from './customer-support.prompt';

const ORDER = { id: 'o1', orderNo: 'ORD-1', status: 'shipped', createdAt: '2026-05-01' };
const LINES = statusLines([ORDER as never], [], []);

function makeFaq(changes: Partial<SiteContent> = {}): SiteContent {
  return { id: 'f1', createdAt: '', updatedAt: '', kind: 'faq', key: 'k', title: 'How to cancel?', body: 'Open My rentals.', locale: 'en', sortOrder: 1, isActive: true, ...changes };
}

async function createPage(options: { aiAnswer?: () => Promise<unknown>; faqResult?: unknown; loggedIn?: boolean; startOpen?: boolean } = {}) {
  const runJson = vi.fn().mockImplementation(options.aiAnswer ?? (() => Promise.resolve({ data: { answer: 'Your order is shipped.', link: '/shop/orders' }, suggestedItems: [] })));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AiGateway, useValue: { runJson } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => (options.loggedIn === false ? null : { id: 'u1' }) } },
      { provide: SiteContentRepository, useValue: { list: () => options.faqResult ?? of([makeFaq()]) } },
      { provide: OrdersRepository, useValue: { list: () => of([ORDER]) } },
      { provide: RentalsRepository, useValue: { list: () => of([]) } },
      { provide: BookingsRepository, useValue: { list: () => of([]) } },
    ],
  });
  const fixture = TestBed.createComponent(CustomerSupportChatComponent);
  fixture.componentRef.setInput('startOpen', options.startOpen ?? true);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('customer-support logic', () => {
  it('uses only the active FAQ entries in their order', () => {
    const list = [makeFaq({ id: 'a', title: 'Second', sortOrder: 2 }), makeFaq({ id: 'b', title: 'Hidden', isActive: false }), makeFaq({ id: 'c', title: 'First', sortOrder: 1 }), makeFaq({ id: 'd', kind: 'banner' })];
    expect(faqEntries(list).map((entry) => entry.title)).toEqual(['First', 'Second']);
  });

  it('writes one status line per record with the page of that record', () => {
    expect(LINES).toEqual([{ text: 'Order ORD-1 is shipped', route: '/shop/orders/o1' }]);
  });

  it('keeps a known route and the page of an own record', () => {
    expect(cleanLink('/shop/orders', [])?.label).toBe('My orders');
    expect(cleanLink('/shop/orders/o1', LINES)?.route).toBe('/shop/orders/o1');
  });

  it('drops unknown routes and records of other people', () => {
    expect(cleanLink('/admin/users', LINES)).toBeNull();
    expect(cleanLink('/shop/orders/someone-else', LINES)).toBeNull();
    expect(cleanLink('https://evil.example', LINES)).toBeNull();
    expect(cleanLink(null, LINES)).toBeNull();
  });
});

describe('customerSupportPrompt', () => {
  it('reads a good answer and an answer without a link', () => {
    expect(customerSupportPrompt.parse({ answer: ' Hi ', link: ' /contact ' })).toEqual({ answer: 'Hi', link: '/contact' });
    expect(customerSupportPrompt.parse({ answer: 'Hi' })).toEqual({ answer: 'Hi', link: null });
  });

  it('rejects an answer without text', () => {
    expect(() => customerSupportPrompt.parse({ link: '/contact' })).toThrow();
    expect(() => customerSupportPrompt.parse({ answer: '  ' })).toThrow();
  });

  it('tells the model never to promise refunds', () => {
    expect(customerSupportPrompt.system).toContain('Never promise a refund');
  });

  it('puts the statuses and the FAQ in the prompt', () => {
    const text = customerSupportPrompt.buildPrompt({ question: 'Where is my order?', history: [], faq: [{ title: 'Cancel', body: 'Use My rentals.' }], statuses: LINES });
    expect(text).toContain('Order ORD-1 is shipped');
    expect(text).toContain('Cancel: Use My rentals.');
  });
});

describe('CustomerSupportChatComponent (floating bubble)', () => {
  it('shows only the bubble at first and opens the chat window when it is clicked', async () => {
    const { fixture } = await createPage({ startOpen: false });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.chat')).toBeNull();
    (root.querySelector('.launcher') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelector('.chat')).not.toBeNull();
    expect(root.textContent).toContain('Hello! Ask me about');
  });

  it('closes the chat window with the × button and keeps the bubble', async () => {
    const { fixture } = await createPage();
    const root = fixture.nativeElement as HTMLElement;
    (root.querySelector('.icon') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelector('.chat')).toBeNull();
    expect(root.querySelector('.launcher')).not.toBeNull();
  });

  it('sends the typed question when the form is submitted, without reloading the page', async () => {
    const { fixture, runJson } = await createPage();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector('input') as HTMLInputElement;
    input.value = '  Where is my order?  ';
    const submit = new Event('submit', { cancelable: true, bubbles: true });
    root.querySelector('form')!.dispatchEvent(submit);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(submit.defaultPrevented).toBe(true);
    expect(runJson).toHaveBeenCalledTimes(1);
    expect(runJson.mock.calls[0][1].question).toBe('Where is my order?');
    expect(input.value).toBe('');
  });

  it('sends nothing when the message is empty', async () => {
    const { fixture, runJson } = await createPage();
    const root = fixture.nativeElement as HTMLElement;
    (root.querySelector('input') as HTMLInputElement).value = '   ';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await fixture.whenStable();
    expect(runJson).not.toHaveBeenCalled();
  });

  it('is shown already open by the support page', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AiGateway, useValue: { runJson: vi.fn() } },
        { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => null } },
        { provide: SiteContentRepository, useValue: { list: () => of([]) } },
        { provide: OrdersRepository, useValue: { list: () => of([]) } },
        { provide: RentalsRepository, useValue: { list: () => of([]) } },
        { provide: BookingsRepository, useValue: { list: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(CustomerSupportPage);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.chat')).not.toBeNull();
  });
});

describe('CustomerSupportChatComponent (answers)', () => {
  it('answers and shows the link button of a known page', async () => {
    const { page, fixture, text } = await createPage();
    await page.ask('Where is my order?');
    fixture.detectChanges();
    expect(text()).toContain('Your order is shipped.');
    expect(page.suggestedLink()?.route).toBe('/shop/orders');
    expect(text()).toContain('My orders');
    expect(text()).toContain('Talk to a human');
  });

  it('sends the statuses of the customer to the AI', async () => {
    const { page, runJson } = await createPage();
    await page.ask('Where is my order?');
    expect(runJson.mock.calls[0][1].statuses[0].text).toBe('Order ORD-1 is shipped');
  });

  it('drops a link to an unknown page', async () => {
    const { page } = await createPage({ aiAnswer: () => Promise.resolve({ data: { answer: 'Go there.', link: '/admin/users' }, suggestedItems: [] }) });
    await page.ask('Hi');
    expect(page.suggestedLink()).toBeNull();
  });

  it('shows an error when the AI fails', async () => {
    const { page, fixture, text } = await createPage({ aiAnswer: () => Promise.reject(new Error('boom')) });
    await page.ask('Hi');
    fixture.detectChanges();
    expect(text()).toContain('Something went wrong');
  });

  it('still works with a warning when the help texts cannot be loaded', async () => {
    const { page, fixture, text } = await createPage({ faqResult: throwError(() => new Error('offline')) });
    fixture.detectChanges();
    expect(text()).toContain('We could not load the help texts.');
    await page.ask('Hi');
    expect(page.messages().length).toBe(3);
  });

  it('works for a visitor without records', async () => {
    const { page, runJson } = await createPage({ loggedIn: false });
    await page.ask('How do I rent?');
    expect(runJson.mock.calls[0][1].statuses).toEqual([]);
  });
});
