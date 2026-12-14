import { companyFinancialReport, type FinancialReportData, type FinancialReportScope } from './company-financial-report';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import type { Rental } from '@data/models/rental.model';
import type { Booking } from '@data/models/booking.model';
import type { User } from '@data/models/user.model';
import type { Company } from '@data/models/company.model';
const order = (id: string, companyId = 'c1', total = 100): Order => ({ id, orderNo: 'ORD-' + id, companyId, userId: 'uid1', createdAt: '2026-12-10T10:00:00Z', updatedAt: '', status: 'pending', totals: { subtotal: total, discount: 0, deliveryFee: 0, total, currency: 'JOD' }, items: [{ productId: 'chair', name: 'Chair', imageUrl: '', quantity: 2, unitPrice: total / 2, lineTotal: total }], delivery: { method: 'pickup', address: { recipientName: 'Customer', phone: '', line1: 'Street', city: 'Amman' } }, statusHistory: [] });
const payment = (id: string, targets: Payment['targets'], amount: number, status: Payment['status'] = 'paid', mock = false): Payment => ({ id, userId: 'uid1', targets, amount, status, mock, reference: 'PAY-' + id, currency: 'JOD', method: 'card', createdAt: '2026-12-12', updatedAt: '2026-12-13', paidAt: '2026-12-12' });
const scope: FinancialReportScope = { companyIds: ['c1'], generatedAt: '2026-12-14', title: 'Company 1' };
function data(orders: Order[] = [order('one')], payments: Payment[] = []): FinancialReportData {
  return { orders, payments, rentals: [], bookings: [], companies: [{ id: 'c1', name: 'Company 1' }, { id: 'c2', name: 'Company 2' }] as Company[], users: [{ id: 'u1', uid: 'uid1', displayName: 'Customer name', email: 'customer@example.com' }] as User[] };
}
function value(sheets: ReturnType<typeof companyFinancialReport>, metric: string, currency = 'JOD') {
  return sheets[0].rows.find(r => r[0] === metric && r[1] === currency)?.[2];
}
describe('Company financial report', () => {
  it('exports full transaction details and names, and does not count pending value as paid revenue', () => {
    const sheets = companyFinancialReport(data(), scope);
    expect(sheets.map(s => s.name)).toEqual(['Summary', 'Sales', 'Sales items', 'Rentals', 'Bookings', 'Payments', 'Refunds and cancellations', 'Notes']);
    expect(value(sheets, 'Paid - real payments')).toBe(0);
    expect(value(sheets, 'Remaining - known amounts only')).toBe(100);
    const sale = sheets[1].rows[1]; expect(sale).toContain('Customer name'); expect(sale).toContain('Company 1');
    expect(sheets[2].rows[1]).toContain('Chair'); expect(sheets[2].rows[1][3]).toBe(2);
  });
  it('keeps cancelled values, refunded records, mock receipts and currencies separate', () => {
    const cancelled = { ...order('cancel'), status: 'cancelled' as const };
    const usd = { ...order('usd'), totals: { ...order('usd').totals, currency: 'USD' as const } };
    const sheets = companyFinancialReport(data([order('one'), cancelled, usd], [payment('real', [{ type: 'order', id: 'one' }], 40), payment('mock', [{ type: 'order', id: 'one' }], 10, 'paid', true), payment('refund', [{ type: 'order', id: 'cancel' }], 100, 'refunded')]), scope);
    expect(value(sheets, 'Paid - real payments')).toBe(40);
    expect(value(sheets, 'Paid - test payments')).toBe(10);
    expect(value(sheets, 'Refunded - real payments')).toBe(100);
    expect(value(sheets, 'Remaining - known amounts only')).toBe(60);
    expect(value(sheets, 'Remaining - known amounts only', 'USD')).toBe(100);
    expect(value(sheets, 'Sales value - excluding cancelled and refunded')).toBe(100);
    expect(value(sheets, 'Sales value - excluding cancelled and refunded', 'USD')).toBe(100);
  });
  it('never attributes a shared company payment in full to each company, or invents transaction allocations', () => {
    const input = data([order('one'), order('two', 'c2', 50)], [payment('shared', [{ type: 'order', id: 'one' }, { type: 'order', id: 'two' }], 150)]);
    const company = companyFinancialReport(input, scope);
    expect(value(company, 'Paid - real payments')).toBe(0);
    expect(value(company, 'Transactions with an unknown paid amount')).toBe(1);
    expect(company[1].rows).not.toEqual(expect.arrayContaining([expect.arrayContaining(['ORD-two'])]));
    expect(company[1].rows[1][10]).toBeNull(); expect(company[1].rows[1][12]).toBeNull();
    expect(company[5].rows[1][10]).toBeNull();
    const platform = companyFinancialReport(input, { ...scope, companyIds: undefined });
    expect(value(platform, 'Paid - real payments')).toBe(150);
    expect(platform[5].rows).toHaveLength(2);
  });
  it('filters creation dates inclusively, retaining later payment evidence and avoiding same-ID collisions', () => {
    const input = data([order('one'), { ...order('old'), createdAt: '2026-11-01' }, order('foreign', 'c2')], [payment('p', [{ type: 'order', id: 'one' }], 100)]);
    const sheets = companyFinancialReport(input, { ...scope, from: '2026-12-10', to: '2026-12-10' });
    expect(sheets[1].rows).toHaveLength(2); expect(sheets[5].rows).toHaveLength(2);
    expect(value(sheets, 'Paid - real payments')).toBe(100);
    expect(() => companyFinancialReport(input, { ...scope, from: '2027-01-01', to: '2026-01-01' })).toThrow();
    const empty = companyFinancialReport(input, { ...scope, companyIds: [] });
    expect(empty[1].rows).toHaveLength(1); expect(empty[5].rows).toHaveLength(1);
  });
  it('includes rental dates, deposits and declared refunds separately from confirmed payment refunds', () => {
    const input = data([]);
    input.rentals = [{ id: 'r1', rentalNo: 'RN-1', companyId: 'c1', userId: 'uid1', createdAt: '2026-12-10', status: 'returned', totalDue: 60, currency: 'JOD', product: { name: 'Tables' }, quantity: 3, startDate: '2026-12-11', endDate: '2026-12-13', depositAmount: 20, return: { returnedAt: '2026-12-12', refundAmount: 10, earlyReturn: true } }] as Rental[];
    input.bookings = [{ id: 'b1', bookingNo: 'BK-1', companyId: 'c1', userId: 'uid1', createdAt: '2026-12-10', status: 'accepted', date: '2026-12-20', refName: 'Hall', kind: 'venue', guests: 80, price: { total: 300, currency: 'JOD' } }] as Booking[];
    const sheets = companyFinancialReport(input, scope);
    expect(value(sheets, 'Rental deposits - already included in totals')).toBe(20);
    expect(value(sheets, 'Refunded - real payments')).toBe(0);
    expect(sheets[3].rows[1]).toContain('2026-12-13'); expect(sheets[4].rows[1]).toContain('Hall');
    expect(sheets[6].rows[1][0]).toBe('Rental return refund field');
  });
  it('does not treat unspecified payment mode, pending receipts or mismatched currencies as real paid money', () => {
    const unknown = payment('unknown', [{ type: 'order', id: 'one' }], 40); Reflect.deleteProperty(unknown, 'mock');
    const input = data([order('one')], [payment('pending', [{ type: 'order', id: 'one' }], 20, 'pending'), { ...payment('foreign', [{ type: 'order', id: 'one' }], 100), currency: 'USD' }, unknown]);
    const sheets = companyFinancialReport(input, scope);
    expect(value(sheets, 'Paid - real payments')).toBe(0);
    expect(value(sheets, 'Paid - real payments', 'USD')).toBe(0);
    expect(sheets[1].rows[1][10]).toBeNull();
  });
});
