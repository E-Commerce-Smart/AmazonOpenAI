// OWNER: Wadea (wadea) — checks the rent lines of the cart and turns them into rental requests.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications';
import { newRentalRequestText, rentalRequestedText } from '@core/notifications/notification-messages';
import { checkRentalRequest, type RentalCheck } from '@core/rental-engine';
import type { Cart } from '@data/models/cart.model';
import type { NewPayment } from '@data/models/payment.model';
import type { Product } from '@data/models/product.model';
import type { NewRental, Rental } from '@data/models/rental.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import type { CartLine } from './rental-cart.service';

export interface DeliveryAddress {
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
}

/** One rent line of the cart, with the product and the result of the rental rules. */
export interface CheckoutLine {
  line: CartLine;
  product: Product | null;
  check: RentalCheck;
}

export class RentalUnavailableError extends Error {}

const MISSING_PRODUCT_CHECK: RentalCheck = {
  canRent: false,
  problems: ['This product is no longer available.'],
  availableUnits: 0,
  quote: null,
};

export function todayAsText(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Only the rent lines belong to this checkout; "buy" lines are paid in the shop checkout. */
export function rentLinesOf(items: CartLine[] | undefined): CartLine[] {
  return (items ?? []).filter((item) => item.mode === 'rent');
}

/** The message shown when the dates are not free any more. Names every product that has a problem. */
export function unavailableMessage(lines: CheckoutLine[]): string {
  const problems = lines
    .filter((checkoutLine) => !checkoutLine.check.canRent)
    .map((checkoutLine) => `${checkoutLine.line.nameSnapshot}: ${checkoutLine.check.problems.join(' ')}`);
  return problems.join(' ');
}

/** The rental record of one rent line. Every rental starts as "requested": the seller decides next. */
export function buildRental(input: {
  checkoutLine: CheckoutLine;
  userId: string;
  address: DeliveryAddress;
  rentalNo: string;
  nowIso: string;
  eventId?: string;
}): NewRental {
  const { checkoutLine, userId, address, rentalNo, nowIso, eventId } = input;
  const { line, product, check } = checkoutLine;
  const quote = check.quote;
  if (!product || !quote) throw new RentalUnavailableError(unavailableMessage([checkoutLine]));

  return {
    rentalNo,
    userId,
    companyId: line.companyId,
    productId: line.itemId,
    // The cart saves "no event" as an empty text; the rental keeps the field out instead.
    eventId: eventId || undefined,
    product: { name: line.nameSnapshot, imageUrl: line.imageSnapshot },
    quantity: line.quantity,
    startDate: line.rentStart ?? '',
    endDate: line.rentEnd ?? '',
    days: quote.days,
    unitPriceDaily: product.rentPriceDaily ?? line.unitPriceSnapshot,
    rentCost: quote.rentCost,
    deliveryFee: quote.deliveryFee,
    depositAmount: quote.depositAmount,
    totalDue: quote.totalDue,
    currency: product.currency,
    status: 'requested',
    delivery: { address },
    return: { dueDate: line.rentEnd ?? '', earlyReturn: false },
    statusHistory: [{ status: 'requested', at: nowIso, byUserId: userId }],
  };
}

export function totalOf(lines: CheckoutLine[], field: 'rentCost' | 'deliveryFee' | 'depositAmount' | 'totalDue'): number {
  const total = lines.reduce((sum, checkoutLine) => sum + (checkoutLine.check.quote?.[field] ?? 0), 0);
  return Math.round(total * 1000) / 1000;
}

@Injectable({ providedIn: 'root' })
export class RentalCheckoutService {
  private readonly carts = inject(CartsRepository);
  private readonly products = inject(ProductsRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly payments = inject(PaymentsRepository);
  private readonly notifications = inject(NotificationService);

  async loadCart(userId: string): Promise<Cart | null> {
    const userCarts = await firstValueFrom(this.carts.list({ userId }));
    return userCarts[0] ?? null;
  }

  /** Reads the product and its rentals again and runs the rental rules on every rent line. */
  async checkLines(lines: CartLine[]): Promise<CheckoutLine[]> {
    const today = todayAsText();
    return Promise.all(
      lines.map(async (line) => {
        const product = await firstValueFrom(this.products.get(line.itemId));
        if (!product) return { line, product: null, check: MISSING_PRODUCT_CHECK };
        const existingRentals = await firstValueFrom(this.rentals.list({ productId: line.itemId }));
        const check = checkRentalRequest(product, existingRentals ?? [], {
          startDate: line.rentStart ?? '',
          endDate: line.rentEnd ?? '',
          quantity: line.quantity,
          today,
        });
        return { line, product, check };
      }),
    );
  }

  /**
   * Checks the availability one last time, then creates the rentals ("requested").
   * The deposit is paid by card on Stripe's page when `payDepositOnStripe` is true (the rentals stay unpaid until the webhook);
   * otherwise one MOCK payment for the deposits is created here. Returns the new rentals.
   */
  async confirm(input: { cart: Cart; userId: string; address: DeliveryAddress; payDepositOnStripe?: boolean }): Promise<Rental[]> {
    const { cart, userId, address, payDepositOnStripe } = input;
    const checkedLines = await this.checkLines(rentLinesOf(cart.items));
    if (checkedLines.length === 0) throw new RentalUnavailableError('Your cart has no rentals.');
    if (checkedLines.some((checkoutLine) => !checkoutLine.check.canRent)) {
      throw new RentalUnavailableError(unavailableMessage(checkedLines));
    }

    const nowIso = new Date().toISOString();
    const rentalNumberBase = Date.now().toString(36).toUpperCase();
    const createdRentals: Rental[] = [];
    for (const [index, checkoutLine] of checkedLines.entries()) {
      const rentalNo = `RN-${rentalNumberBase}-${index + 1}`;
      const rental = buildRental({ checkoutLine, userId, address, rentalNo, nowIso, eventId: cart.eventId });
      createdRentals.push(await firstValueFrom(this.rentals.create(rental)));
    }

    const payment = payDepositOnStripe ? null : await this.createDepositPayment(userId, createdRentals, nowIso);
    const rentalsWithPayment = payment
      ? await Promise.all(createdRentals.map((rental) => firstValueFrom(this.rentals.update(rental.id, { paymentId: payment.id }))))
      : createdRentals;

    // The rent lines are done; lines for buying stay in the cart.
    const remainingItems = (cart.items ?? []).filter((item) => item.mode !== 'rent');
    await firstValueFrom(this.carts.update(cart.id, { items: remainingItems }));
    await this.notifyAboutRentals(createdRentals);
    return rentalsWithPayment;
  }

  /** The customer gets a receipt, and the owner of each company is told about the new request. */
  private async notifyAboutRentals(rentals: Rental[]): Promise<void> {
    for (const rental of rentals) {
      const requested = rentalRequestedText(rental);
      await this.notifications.notify(rental.userId, 'rental', requested.title, requested.body, `/rentals/${rental.id}`);
      const newRequest = newRentalRequestText(rental);
      await this.notifications.notifyCompanyOwner(rental.companyId, 'rental', newRequest.title, newRequest.body, '/seller/rentals');
    }
  }

  /** MOCK payment (no card data). Only created when a deposit is due. */
  private async createDepositPayment(userId: string, createdRentals: Rental[], nowIso: string) {
    const depositTotal = createdRentals.reduce((sum, rental) => sum + rental.depositAmount, 0);
    if (depositTotal <= 0) return null;

    const payment: NewPayment = {
      userId,
      amount: Math.round(depositTotal * 1000) / 1000,
      currency: createdRentals[0].currency,
      method: 'card',
      status: 'paid',
      mock: true,
      reference: `MOCK-${createdRentals[0].rentalNo}`,
      targets: createdRentals.map((rental) => ({ type: 'rental' as const, id: rental.id })),
      paidAt: nowIso,
    };
    return firstValueFrom(this.payments.create(payment));
  }
}
