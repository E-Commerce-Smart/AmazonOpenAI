// Tests of page #39 My Addresses.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Address } from '@data/models/address.model';
import { AddressesRepository } from '@data/repositories/addresses.repository';
import { addressesToUnsetDefault, decideDefault, nextDefaultAfterDelete, sortAddresses } from '../../services/my-addresses.logic';
import { MyAddressesPage } from './my-addresses.page';

function makeAddress(changes: Partial<Address> = {}): Address {
  return {
    id: 'a1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    userId: 'u1',
    label: 'Home',
    kind: 'delivery',
    recipientName: 'Sara',
    phone: '0791234567',
    line1: 'Street 1',
    city: 'Amman',
    country: 'Jordan',
    isDefault: false,
    ...changes,
  };
}

const VALID_FORM = {
  label: 'Office',
  kind: 'delivery' as const,
  recipientName: 'Sara',
  phone: '0791234567',
  line1: 'Street 2',
  line2: '',
  city: 'Amman',
  country: 'Jordan',
  isDefault: false,
};

/** A tiny in-memory repository, so the page can be tested like with a real database. */
function makeRepository(start: Address[], failList = false) {
  const rows = [...start];
  let nextId = 100;
  return {
    rows,
    list: () => (failList ? throwError(() => new Error('offline')) : of(rows.map((row) => ({ ...row })))),
    create: (data: Omit<Address, 'id' | 'createdAt' | 'updatedAt'>) => {
      const row = { ...data, id: `n${nextId++}`, createdAt: `2026-02-0${nextId - 99}T00:00:00.000Z`, updatedAt: '' };
      rows.push(row);
      return of(row);
    },
    update: (id: string, changes: Partial<Address>) => {
      const row = rows.find((item) => item.id === id) as Address;
      Object.assign(row, changes);
      return of({ ...row });
    },
    delete: (id: string) => {
      rows.splice(rows.findIndex((item) => item.id === id), 1);
      return of(undefined);
    },
  };
}

async function createPage(start: Address[], failList = false) {
  const repository = makeRepository(start, failList);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: AddressesRepository, useValue: repository },
    ],
  });
  const fixture = TestBed.createComponent(MyAddressesPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, repository, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('my-addresses logic', () => {
  it('makes the first address the default one', () => {
    expect(decideDefault([], null, false)).toBe(true);
  });

  it('keeps the current default ticked while editing it', () => {
    const current = makeAddress({ isDefault: true });
    expect(decideDefault([current], current, false)).toBe(true);
    expect(decideDefault([current, makeAddress({ id: 'a2' })], makeAddress({ id: 'a2' }), false)).toBe(false);
  });

  it('finds the old defaults to unset', () => {
    const list = [makeAddress({ id: 'a1', isDefault: true }), makeAddress({ id: 'a2' })];
    expect(addressesToUnsetDefault(list, 'a2').map((address) => address.id)).toEqual(['a1']);
    expect(addressesToUnsetDefault(list, 'a1')).toEqual([]);
  });

  it('picks a new default only when the default was deleted', () => {
    const rest = [makeAddress({ id: 'a2' })];
    expect(nextDefaultAfterDelete(rest, makeAddress({ isDefault: true }))?.id).toBe('a2');
    expect(nextDefaultAfterDelete(rest, makeAddress({ isDefault: false }))).toBeNull();
  });

  it('shows the default address first', () => {
    const sorted = sortAddresses([makeAddress({ id: 'a1' }), makeAddress({ id: 'a2', isDefault: true })]);
    expect(sorted[0].id).toBe('a2');
  });
});

describe('MyAddressesPage', () => {
  it('lists the addresses of the user with the default badge', async () => {
    const { text } = await createPage([makeAddress({ isDefault: true })]);
    expect(text()).toContain('Home');
    expect(text()).toContain('Street 1 · Amman, Jordan');
    expect(text()).toContain('default');
  });

  it('shows the empty state when there are no addresses', async () => {
    const { text } = await createPage([]);
    expect(text()).toContain('No addresses yet');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage([], true);
    expect(text()).toContain('We could not load your addresses.');
  });

  it('adds a new address and makes the first one the default', async () => {
    const { page, repository } = await createPage([]);
    page.startNew();
    page.form.setValue(VALID_FORM);
    await page.save();
    expect(repository.rows).toHaveLength(1);
    expect(repository.rows[0].isDefault).toBe(true);
  });

  it('unsets the old default when a new default is chosen', async () => {
    const { page, repository } = await createPage([makeAddress({ id: 'a1', isDefault: true }), makeAddress({ id: 'a2' })]);
    await page.makeDefault(makeAddress({ id: 'a2' }));
    expect(repository.rows.find((row) => row.id === 'a1')?.isDefault).toBe(false);
    expect(repository.rows.find((row) => row.id === 'a2')?.isDefault).toBe(true);
    expect(repository.rows.filter((row) => row.isDefault)).toHaveLength(1);
  });

  it('sends nothing when the form is not valid', async () => {
    const { page, repository } = await createPage([]);
    page.startNew();
    page.form.setValue({ ...VALID_FORM, label: '', phone: 'abc' });
    await page.save();
    expect(repository.rows).toHaveLength(0);
    expect(page.form.controls.label.touched).toBe(true);
  });

  it('asks before deleting and then gives the default to another address', async () => {
    const { page, repository } = await createPage([makeAddress({ id: 'a1', isDefault: true }), makeAddress({ id: 'a2' })]);
    page.addressToDelete.set(makeAddress({ id: 'a1', isDefault: true }));
    expect(repository.rows).toHaveLength(2);
    await page.confirmDelete();
    expect(repository.rows.map((row) => row.id)).toEqual(['a2']);
    expect(repository.rows[0].isDefault).toBe(true);
  });
});
