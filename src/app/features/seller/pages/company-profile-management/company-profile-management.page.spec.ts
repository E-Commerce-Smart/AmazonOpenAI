import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Company } from '@data/models/company.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { CompanyProfileManagementPage } from './company-profile-management.page';

const company: Company = { id: 'company-1', createdAt: '2026-12-10T00:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z', ownerUserId: 'seller-1', name: 'Test company', slug: 'test-company', kinds: ['equipment'], logoUrl: '', coverUrl: '', description: 'A professional event equipment company serving Amman and nearby cities.', businessType: 'Event equipment', location: { city: 'Amman', address: 'Airport Road' }, contact: { phone: '+962790000000', email: 'company@example.com' }, gallery: [], rating: { average: 0, count: 0 }, stats: { productCount: 1, serviceCount: 1 }, status: 'approved' };

describe('CompanyProfileManagementPage', () => {
  it('shows validation feedback and reads the updated profile back', async () => {
    const updated = { ...company, name: 'Updated event company' };
    const companies = { get: vi.fn().mockReturnValueOnce(of(company)).mockReturnValueOnce(of(updated)), update: vi.fn(() => of(updated)) };
    await TestBed.configureTestingModule({ imports: [CompanyProfileManagementPage], providers: [provideRouter([]), { provide: AuthService, useValue: { whenReady: vi.fn().mockResolvedValue(undefined), profile: () => ({ companyId: 'company-1' }) } }, { provide: CompaniesRepository, useValue: companies }] }).compileComponents();
    const fixture = TestBed.createComponent(CompanyProfileManagementPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;

    page.form.controls.name.setValue('');
    await page.save();
    expect(page.saveError()).toContain('required field');
    expect(companies.update).not.toHaveBeenCalled();

    page.form.controls.name.setValue(updated.name);
    await page.save();
    expect(companies.update).toHaveBeenCalledWith('company-1', expect.objectContaining({ name: updated.name }));
    expect(companies.get).toHaveBeenLastCalledWith('company-1');
    expect(page.company()?.name).toBe(updated.name);
    expect(page.saveMessage()).toContain('saved');
  });
});
