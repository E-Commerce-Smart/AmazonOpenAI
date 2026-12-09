// Tests of page #53 Manage Companies.
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { EmailService } from '@core/email/email.service';
import type { Company } from '@data/models/company.model';
import type { User } from '@data/models/user.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { NotificationsRepository } from '@data/repositories/notifications.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { availableActions, buildDecisionEmail, companiesInTab, needsReason, statusesAfter } from '../../services/manage-companies.logic';
import { ManageCompaniesPage } from './manage-companies.page';

function makeCompany(changes: Partial<Company> = {}): Company {
  return {
    id: 'c1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ownerUserId: 'u1',
    name: 'Gold Events',
    slug: 'gold-events',
    kinds: ['equipment'],
    logoUrl: '',
    coverUrl: '',
    description: 'We rent chairs.',
    businessType: 'Equipment company',
    location: { city: 'Amman', address: 'Street 5' },
    contact: { phone: '0791234567', email: 'info@gold.com' },
    gallery: [],
    rating: { average: 0, count: 0 },
    stats: { productCount: 0, serviceCount: 0 },
    status: 'pending',
    ...changes,
  };
}

function makeOwner(changes: Partial<User> = {}): User {
  return {
    id: 'u1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    uid: 'firebase-1',
    email: 'owner@gold.com',
    displayName: 'Omar',
    role: 'company',
    status: 'pending',
    preferences: { language: 'ar', currency: 'JOD' },
    biometric: { passkeyEnabled: false, faceEnabled: false },
    ...changes,
  };
}

async function createPage(options: { companies?: Company[]; listResult?: unknown; emailResult?: { ok: boolean; error?: string }; userUpdateFails?: boolean } = {}) {
  const order: string[] = [];
  const userUpdate = vi.fn().mockImplementation(() => {
    order.push('user');
    return options.userUpdateFails ? throwError(() => new Error('offline')) : of({});
  });
  const companyUpdate = vi.fn().mockImplementation(() => {
    order.push('company');
    return of({});
  });
  const createNotification = vi.fn().mockReturnValue(of({}));
  const send = vi.fn().mockResolvedValue(options.emailResult ?? { ok: true });
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve() } },
      { provide: CompaniesRepository, useValue: { list: () => options.listResult ?? of(options.companies ?? []), update: companyUpdate } },
      { provide: UsersRepository, useValue: { list: () => of([makeOwner()]), get: () => of(makeOwner()), update: userUpdate } },
      { provide: NotificationsRepository, useValue: { create: createNotification } },
      { provide: EmailService, useValue: { send } },
    ],
  });
  const fixture = TestBed.createComponent(ManageCompaniesPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, order, userUpdate, companyUpdate, createNotification, send, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('manage-companies logic', () => {
  it('puts every company in the tab of its status', () => {
    const list = [makeCompany({ id: 'a' }), makeCompany({ id: 'b', status: 'approved' })];
    expect(companiesInTab(list, 'pending').map((company) => company.id)).toEqual(['a']);
    expect(companiesInTab(list, 'approved').map((company) => company.id)).toEqual(['b']);
  });

  it('gives the right buttons to each status', () => {
    expect(availableActions(makeCompany())).toEqual(['approve', 'reject']);
    expect(availableActions(makeCompany({ status: 'approved' }))).toEqual(['suspend']);
    expect(availableActions(makeCompany({ status: 'suspended' }))).toEqual(['reactivate']);
    expect(availableActions(makeCompany({ status: 'rejected' }))).toEqual([]);
  });

  it('asks for a reason when rejecting or suspending only', () => {
    expect(needsReason('reject')).toBe(true);
    expect(needsReason('suspend')).toBe(true);
    expect(needsReason('approve')).toBe(false);
  });

  it('changes the company and the owner to matching statuses', () => {
    expect(statusesAfter('approve')).toEqual({ company: 'approved', user: 'active' });
    expect(statusesAfter('reject')).toEqual({ company: 'rejected', user: 'rejected' });
    expect(statusesAfter('suspend')).toEqual({ company: 'suspended', user: 'suspended' });
  });

  it('builds the approved e-mail in the language of the owner', () => {
    expect(buildDecisionEmail(makeOwner(), 'approve', '')).toEqual({ to: 'owner@gold.com', template: 'account-approved', data: { name: 'Omar', lang: 'ar' } });
  });

  it('builds the rejected e-mail with the reason', () => {
    const email = buildDecisionEmail(makeOwner(), 'reject', ' Missing documents ');
    expect(email.template).toBe('account-rejected');
    expect(email.data['reason']).toBe('Missing documents');
  });
});

describe('ManageCompaniesPage', () => {
  it('shows the pending companies first with their owner', async () => {
    const { text } = await createPage({ companies: [makeCompany(), makeCompany({ id: 'c2', name: 'Active Shop', status: 'approved' })] });
    expect(text()).toContain('Gold Events');
    expect(text()).toContain('Omar');
    expect(text()).not.toContain('Active Shop');
  });

  it('shows the empty state of a tab with no companies', async () => {
    const { text } = await createPage({ companies: [] });
    expect(text()).toContain('No companies here');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ listResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load the companies.');
  });

  it('approves: user first, then company, then notification and e-mail', async () => {
    const { page, order, userUpdate, companyUpdate, createNotification, send } = await createPage({ companies: [makeCompany()] });
    page.startDecision(makeCompany(), 'approve');
    expect(userUpdate).not.toHaveBeenCalled();
    await page.confirmWithoutReason();
    expect(order).toEqual(['user', 'company']);
    expect(userUpdate).toHaveBeenCalledWith('u1', { status: 'active' });
    expect(companyUpdate.mock.calls[0][1].status).toBe('approved');
    expect(createNotification).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].template).toBe('account-approved');
    expect(page.companies()[0].status).toBe('approved');
  });

  it('submits the reject form from the screen without reloading the page', async () => {
    const { page, fixture, userUpdate } = await createPage({ companies: [makeCompany()] });
    page.startDecision(makeCompany(), 'reject');
    fixture.detectChanges();
    page.reasonControl.setValue('The documents are missing');

    const form = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    const submit = new Event('submit', { cancelable: true });
    form.dispatchEvent(submit);
    await fixture.whenStable();

    expect(submit.defaultPrevented).toBe(true); // otherwise the browser reloads the page
    expect(userUpdate).toHaveBeenCalledWith('u1', { status: 'rejected' });
  });

  it('rejects only with a reason and sends account-rejected', async () => {
    const { page, userUpdate, send } = await createPage({ companies: [makeCompany()] });
    page.startDecision(makeCompany(), 'reject');
    page.reasonControl.setValue('no');
    await page.confirmWithReason();
    expect(userUpdate).not.toHaveBeenCalled();

    page.reasonControl.setValue('The documents are missing');
    await page.confirmWithReason();
    expect(userUpdate).toHaveBeenCalledWith('u1', { status: 'rejected' });
    expect(send.mock.calls[0][0].template).toBe('account-rejected');
    expect(send.mock.calls[0][0].data.reason).toBe('The documents are missing');
  });

  it('does not touch the company when the owner update fails', async () => {
    const { page, companyUpdate, send, fixture, text } = await createPage({ companies: [makeCompany()], userUpdateFails: true });
    page.startDecision(makeCompany(), 'approve');
    await page.confirmWithoutReason();
    fixture.detectChanges();
    expect(companyUpdate).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(text()).toContain('We could not save the change.');
  });

  it('keeps the decision and warns when the e-mail fails', async () => {
    const { page, fixture, text } = await createPage({ companies: [makeCompany()], emailResult: { ok: false, error: 'The e-mail service is not reachable.' } });
    page.startDecision(makeCompany(), 'approve');
    await page.confirmWithoutReason();
    fixture.detectChanges();
    expect(page.companies()[0].status).toBe('approved');
    expect(text()).toContain('the e-mail was not sent');
  });
});
