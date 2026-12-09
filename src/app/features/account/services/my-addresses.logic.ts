// Page #39 My Addresses — the small pure functions of the page (easy to test).
import type { Address, NewAddress } from '@data/models/address.model';

export interface AddressFormValues {
  label: string;
  kind: Address['kind'];
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  country: string;
  isDefault: boolean;
}

/** Turns the form values into the data we save. Texts are trimmed; an empty line2 is not saved. */
export function buildAddressData(userId: string, values: AddressFormValues, isDefault: boolean): NewAddress {
  const line2 = values.line2.trim();
  return {
    userId,
    label: values.label.trim(),
    kind: values.kind,
    recipientName: values.recipientName.trim(),
    phone: values.phone.trim(),
    line1: values.line1.trim(),
    ...(line2 ? { line2 } : {}),
    city: values.city.trim(),
    country: values.country.trim(),
    isDefault,
  };
}

/**
 * Decides if the saved address is the default one. Rule: a user has exactly one default.
 * The first address is always the default, and the current default cannot be un-ticked (pick another one instead).
 */
export function decideDefault(addresses: Address[], editing: Address | null, wantsDefault: boolean): boolean {
  if (wantsDefault) return true;
  if (addresses.length === 0) return true;
  return editing?.isDefault === true;
}

/** The addresses that must lose their default flag when `newDefaultId` becomes the default. */
export function addressesToUnsetDefault(addresses: Address[], newDefaultId: string): Address[] {
  return addresses.filter((address) => address.isDefault && address.id !== newDefaultId);
}

/** After a delete: the address that should become the default (only when the default was deleted). */
export function nextDefaultAfterDelete(remaining: Address[], deleted: Address): Address | null {
  if (!deleted.isDefault || remaining.length === 0) return null;
  return remaining[0];
}

export function addressText(address: Address): string {
  const lines = [address.line1, address.line2, `${address.city}, ${address.country}`];
  return lines.filter((line) => !!line).join(' · ');
}

/** The default address comes first, then the newest. */
export function sortAddresses(addresses: Address[]): Address[] {
  return [...addresses].sort((first, second) => {
    if (first.isDefault !== second.isDefault) return first.isDefault ? -1 : 1;
    return second.createdAt.localeCompare(first.createdAt);
  });
}
