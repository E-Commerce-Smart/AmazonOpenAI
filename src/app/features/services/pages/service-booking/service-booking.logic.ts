import type { Service } from '@data/models/service.model';

export type ServiceQuantityUnit = 'hours' | 'days';

export function serviceQuantityUnit(service: Service): ServiceQuantityUnit | null {
  if ((service.packages ?? []).length > 0) return null;
  if (service.pricing.model === 'per-hour') return 'hours';
  if (service.pricing.model === 'per-day') return 'days';
  return null;
}

export function estimateServicePrice(service: Service, guests: number, quantity: number, packageId: string): number {
  const selectedPackage = (service.packages ?? []).find((item) => item.id === packageId);
  if (selectedPackage) return selectedPackage.price;
  if (service.pricing.model === 'per-person') return service.pricing.basePrice * guests;
  if (service.pricing.model === 'per-hour' || service.pricing.model === 'per-day') {
    return service.pricing.basePrice * quantity;
  }
  return service.pricing.basePrice;
}

export function isServiceAvailable(service: Service, date: string, quantity: number, unit: ServiceQuantityUnit | null): boolean {
  const availability = service.availability;
  if (date < availability.from) return false;
  if ((availability.blockedDates ?? []).includes(date)) return false;
  if (unit !== 'days') return date <= availability.to;

  const finalDate = addDays(date, quantity - 1);
  if (finalDate > availability.to) return false;
  for (let dayOffset = 0; dayOffset < quantity; dayOffset += 1) {
    if ((availability.blockedDates ?? []).includes(addDays(date, dayOffset))) return false;
  }
  return true;
}

function addDays(date: string, amount: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + amount);
  return day.toISOString().slice(0, 10);
}
