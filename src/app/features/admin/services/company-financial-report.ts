import type { Company } from '@data/models/company.model';
import type { User } from '@data/models/user.model';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import type { Booking } from '@data/models/booking.model';
import type { Payment } from '@data/models/payment.model';
import type { ReportCell, ReportSheet } from './report-xlsx';

export interface FinancialReportData { companies: Company[]; users: User[]; orders: Order[]; rentals: Rental[]; bookings: Booking[]; payments: Payment[]; }
export interface FinancialReportScope { companyIds?: string[]; from?: string; to?: string; generatedAt: string; title: string; }
interface Transaction { key: string; type: string; id: string; number: string; companyId: string; userId: string; created: string; status: string; total: number; currency: string; eventId?: string; paymentId?: string; excluded: boolean; }
const round = (value: number) => Math.round((value + Number.EPSILON) * 1000) / 1000;
const keyOf = (type: string, id: string) => type + ':' + id;

/** All totals are derived from source records. Missing payment allocations stay unknown, never invented. */
export function companyFinancialReport(data: FinancialReportData, scope: FinancialReportScope): ReportSheet[] {
  if (scope.from && scope.to && scope.from > scope.to) throw new Error('End date must not precede start date');
  const companyNames = new Map(data.companies.map(c => [c.id, c.name]));
  const users = new Map(data.users.flatMap(u => [[u.id, u], [u.uid, u]] as [string, User][]));
  const all: Transaction[] = [
    ...data.orders.map(o => ({ key: keyOf('order', o.id), type: 'Order', id: o.id, number: o.orderNo, companyId: o.companyId, userId: o.userId, created: o.createdAt, status: o.status, total: o.totals.total, currency: o.totals.currency, eventId: o.eventId, paymentId: o.paymentId, excluded: ['cancelled', 'refunded'].includes(o.status) })),
    ...data.rentals.map(r => ({ key: keyOf('rental', r.id), type: 'Rental', id: r.id, number: r.rentalNo, companyId: r.companyId, userId: r.userId, created: r.createdAt, status: r.status, total: r.totalDue, currency: r.currency, eventId: r.eventId, paymentId: r.paymentId, excluded: ['cancelled', 'rejected'].includes(r.status) })),
    ...data.bookings.map(b => ({ key: keyOf('booking', b.id), type: 'Booking', id: b.id, number: b.bookingNo, companyId: b.companyId, userId: b.userId, created: b.createdAt, status: b.status, total: b.price.total, currency: b.price.currency, eventId: b.eventId, excluded: ['cancelled', 'rejected'].includes(b.status) })),
  ];
  const allowed = (t: Transaction) => (scope.companyIds === undefined || scope.companyIds.includes(t.companyId)) && (!scope.from || t.created.slice(0, 10) >= scope.from) && (!scope.to || t.created.slice(0, 10) <= scope.to);
  const selected = all.filter(allowed); const selectedKeys = new Set(selected.map(t => t.key));
  const byKey = new Map(all.map(t => [t.key, t]));
  const payments = Array.from(new Map(data.payments.map(p => [p.id, p])).values()).map(payment => {
    const targetKeys = Array.from(new Set([...(payment.targets ?? []).map(t => keyOf(t.type, t.id)), ...all.filter(t => t.paymentId === payment.id).map(t => t.key)]));
    const targets = targetKeys.map(key => byKey.get(key));
    const relevant = targets.filter((t): t is Transaction => !!t && selectedKeys.has(t.key));
    const fullyInScope = targetKeys.length > 0 && targets.every(t => !!t && selectedKeys.has(t.key) && t.currency === payment.currency);
    return { payment, targetKeys, targets, relevant, fullyInScope };
  }).filter(p => p.relevant.length > 0);
  const balance = (t: Transaction) => {
    const linked = payments.filter(p => p.relevant.some(target => target.key === t.key));
    const shared = linked.some(p => p.payment.status === 'paid' && p.payment.mock === false && (p.targetKeys.length !== 1 || p.payment.currency !== t.currency));
    const paid = round(linked.filter(p => p.targetKeys.length === 1 && p.payment.status === 'paid' && p.payment.mock === false && p.payment.currency === t.currency).reduce((sum, p) => sum + p.payment.amount, 0));
    const demo = round(linked.filter(p => p.targetKeys.length === 1 && p.payment.status === 'paid' && p.payment.mock === true && p.payment.currency === t.currency).reduce((sum, p) => sum + p.payment.amount, 0));
    return { paid: shared ? null : paid, demo, remaining: t.excluded || shared ? null : round(Math.max(0, t.total - paid)), credit: shared ? null : round(Math.max(0, paid - t.total)), note: shared ? 'Shared payment: amount not allocated to this transaction' : linked.length ? linked.map(p => p.payment.status + (p.payment.mock === true ? ' (mock)' : p.payment.mock === false ? ' (real)' : ' (mode not recorded)')).join('; ') : 'No payment record', references: linked.map(p => p.payment.reference || p.payment.id).join('; ') };
  };
  const identity = (t: Transaction): ReportCell[] => [t.number, t.id, companyNames.get(t.companyId) || t.companyId, t.companyId, users.get(t.userId)?.displayName || t.userId, t.userId, users.get(t.userId)?.email, t.created, t.status, t.eventId];
  const financial = (t: Transaction): ReportCell[] => {
    const b = balance(t); return [b.paid, b.demo, b.remaining, b.credit, b.note, b.references];
  };
  const identityHeaders = ['Number', 'ID', 'Company', 'Company ID', 'Customer', 'Customer ID', 'Customer email', 'Created (ISO)', 'Status', 'Event ID'];
  const financialHeaders = ['Recorded paid (real)', 'Recorded paid (mock)', 'Recorded balance (known)', 'Recorded credit (known)', 'Payment status / allocation', 'Payment references'];
  const meta: ReportCell[][] = [[scope.title], ['Transaction creation period', scope.from || 'All dates', scope.to || 'All dates'], ['Generated at (ISO)', scope.generatedAt], ['Payment basis', 'All recorded payments linked to the selected transactions, regardless of payment date. Real and mock payments are separate.']];
  const sheet = (name: string, headers: string[], rows: ReportCell[][]): ReportSheet => ({ name, headerRow: 5, rows: [...meta.map(row => [...row]), headers, ...rows] });
  const summary: ReportCell[][] = [['Selected companies', '', data.companies.filter(c => scope.companyIds === undefined || scope.companyIds.includes(c.id)).length], ['Orders', '', selected.filter(t => t.type === 'Order').length], ['Rentals', '', selected.filter(t => t.type === 'Rental').length], ['Bookings', '', selected.filter(t => t.type === 'Booking').length]];
  const currencies = [...new Set([...selected.map(t => t.currency), ...payments.map(p => p.payment.currency)])].sort();
  for (const currency of currencies) {
    const records = selected.filter(t => t.currency === currency); const payable = records.filter(t => !t.excluded);
    const receipt = (status: Payment['status'], mock: boolean) => round(payments.filter(p => p.fullyInScope && p.payment.currency === currency && p.payment.status === status && p.payment.mock === mock).reduce((sum, p) => sum + p.payment.amount, 0));
    const unallocated = payments.filter(p => !p.fullyInScope && p.payment.currency === currency);
    summary.push(
      ['All transaction value (includes pending/cancelled)', currency, round(records.reduce((sum, t) => sum + t.total, 0))],
      ...['Order', 'Rental', 'Booking'].map(type => [type + ' value excluding cancelled/rejected/refunded', currency, round(payable.filter(t => t.type === type).reduce((sum, t) => sum + t.total, 0))] as ReportCell[]),
      ['Recorded paid receipts (real, fully in scope)', currency, receipt('paid', false)], ['Recorded paid receipts (mock, fully in scope)', currency, receipt('paid', true)],
      ['Refunded payment records (real, fully in scope)', currency, receipt('refunded', false)], ['Refunded payment records (mock, fully in scope)', currency, receipt('refunded', true)],
      ['Recorded balance against real receipts (known transactions only)', currency, round(payable.reduce((sum, t) => sum + (balance(t).remaining ?? 0), 0))],
      ['Transactions with unknown payment allocation', currency, payable.filter(t => balance(t).paid === null).length],
      ['Shared or mismatched-currency payment records (not attributed)', currency, unallocated.length],
      ['Cancelled/rejected/refunded transaction value', currency, round(records.filter(t => t.excluded).reduce((sum, t) => sum + t.total, 0))],
      ['Rental deposits included in rental totals (not revenue)', currency, round(data.rentals.filter(r => selectedKeys.has(keyOf('rental', r.id)) && r.currency === currency).reduce((sum, r) => sum + (r.depositAmount ?? 0), 0))],
    );
  }
  const orders = data.orders.filter(o => selectedKeys.has(keyOf('order', o.id)));
  const rentals = data.rentals.filter(r => selectedKeys.has(keyOf('rental', r.id)));
  const bookings = data.bookings.filter(b => selectedKeys.has(keyOf('booking', b.id)));
  const orderRows = orders.map(o => [...identity(byKey.get(keyOf('order', o.id))!), o.items?.length ?? 0, o.totals.subtotal, o.totals.discount, o.totals.deliveryFee, o.totals.total, o.totals.currency, ...financial(byKey.get(keyOf('order', o.id))!), o.delivery?.method, o.delivery?.expectedDate, o.delivery?.address?.recipientName, o.delivery?.address?.city, o.delivery?.address?.line1, o.shipping?.carrier, o.shipping?.trackingNo, o.shipping?.status, o.notes]);
  const itemRows = orders.flatMap(o => (o.items ?? []).map((item, i) => [o.orderNo, o.id, i + 1, companyNames.get(o.companyId) || o.companyId, item.productId, item.name, item.quantity, item.unitPrice, item.lineTotal, o.totals.currency]));
  const rentalRows = rentals.map(r => [...identity(byKey.get(keyOf('rental', r.id))!), r.productId, r.product?.name, r.quantity, r.startDate, r.endDate, r.days, r.unitPriceDaily, r.rentCost, r.deliveryFee, r.depositAmount, r.totalDue, r.currency, ...financial(byKey.get(keyOf('rental', r.id))!), r.delivery?.scheduledDate, r.delivery?.deliveredAt, r.return?.dueDate, r.return?.returnedAt, r.return?.earlyReturn, r.return?.refundAmount, r.return?.conditionNotes, r.cancellationReason, r.contractId]);
  const bookingRows = bookings.map(b => [...identity(byKey.get(keyOf('booking', b.id))!), b.kind, b.refId, b.refName, b.packageId, b.eventType, b.date, b.startTime, b.endTime, b.guests, b.quantity, b.quantityUnit, b.price.total, b.price.depositAmount, b.price.currency, ...financial(byKey.get(keyOf('booking', b.id))!), b.location?.city, b.location?.address, b.notes, b.rejectionReason]);
  const paymentRows = payments.map(p => [p.payment.id, p.payment.reference, users.get(p.payment.userId)?.displayName || p.payment.userId, p.payment.userId, p.payment.createdAt, p.payment.paidAt, p.payment.updatedAt, p.payment.method, p.payment.status, p.payment.mock === true ? 'Mock' : p.payment.mock === false ? 'Real' : 'Not recorded', p.payment.amount, p.payment.currency, p.targetKeys.join('; '), p.relevant.map(t => t.number).join('; '), p.fullyInScope ? p.payment.amount : null, p.fullyInScope ? 'Entire payment belongs to the selected scope; counted once' : 'Shared across scopes, unresolved targets or currency mismatch; no amount attributed']);
  const exceptionRows: ReportCell[][] = [
    ...selected.filter(t => t.excluded).map(t => [t.type + ' ' + t.status, t.number, companyNames.get(t.companyId) || t.companyId, t.userId, t.created, t.status, t.total, t.currency, 'Transaction value, not proof of a refund', t.type === 'Rental' ? rentals.find(r => r.id === t.id)?.cancellationReason : t.type === 'Booking' ? bookings.find(b => b.id === t.id)?.rejectionReason || bookings.find(b => b.id === t.id)?.notes : orders.find(o => o.id === t.id)?.notes]),
    ...payments.filter(p => p.payment.status === 'refunded').map(p => ['Refunded payment record', p.payment.reference, p.relevant.map(t => companyNames.get(t.companyId) || t.companyId).filter((v, i, a) => a.indexOf(v) === i).join('; '), p.payment.userId, p.payment.updatedAt, p.payment.status, p.payment.amount, p.payment.currency, p.payment.mock === true ? 'Mock refund record' : p.payment.mock === false ? 'Real payment marked refunded; partial refund breakdown is not recorded' : 'Payment mode not recorded', 'No separate refund timestamp/reason recorded']),
    ...rentals.filter(r => r.return?.refundAmount !== undefined).map(r => ['Rental return refund field', r.rentalNo, companyNames.get(r.companyId) || r.companyId, r.userId, r.return?.returnedAt, r.status, r.return?.refundAmount, r.currency, 'Declared refund; not proof of a payment refund. Do not add to payment refunds.', r.return?.conditionNotes]),
  ];
  const sheets = [
    sheet('Summary', ['Metric', 'Currency', 'Value'], summary),
    sheet('Sales', [...identityHeaders, 'Product lines', 'Subtotal', 'Discount', 'Delivery fee', 'Order total', 'Currency', ...financialHeaders, 'Delivery method', 'Expected delivery', 'Recipient', 'City', 'Address', 'Carrier', 'Tracking number', 'Shipping status', 'Notes'], orderRows),
    sheet('Sales items', ['Order number', 'Order ID', 'Line', 'Company', 'Product ID', 'Product', 'Quantity', 'Unit price', 'Line total', 'Currency'], itemRows),
    sheet('Rentals', [...identityHeaders, 'Product ID', 'Product', 'Quantity', 'Start date', 'End date', 'Days', 'Daily unit price', 'Rent cost', 'Delivery fee', 'Deposit', 'Total due', 'Currency', ...financialHeaders, 'Scheduled delivery', 'Delivered at', 'Return due', 'Returned at', 'Early return', 'Declared return refund', 'Condition notes', 'Cancellation reason', 'Contract ID'], rentalRows),
    sheet('Bookings', [...identityHeaders, 'Kind', 'Listing ID', 'Listing', 'Package ID', 'Event type', 'Booking date', 'Start time', 'End time', 'Guests', 'Quantity', 'Quantity unit', 'Booking total', 'Deposit included', 'Currency', ...financialHeaders, 'City', 'Address', 'Notes', 'Rejection reason'], bookingRows),
    sheet('Payments', ['Payment ID', 'Reference', 'Customer', 'Customer ID', 'Created at', 'Paid at', 'Updated at', 'Method', 'Status', 'Mode', 'Full payment amount (not company allocation)', 'Currency', 'All target keys', 'Selected transactions', 'Amount attributable to selected scope', 'Attribution note'], paymentRows),
    sheet('Refunds and cancellations', ['Record type', 'Reference', 'Company', 'Customer ID', 'Recorded date (see type)', 'Status', 'Recorded value', 'Currency', 'Financial meaning', 'Reason / notes'], exceptionRows),
    sheet('Notes', ['Topic', 'Definition'], [
      ['Scope', scope.title], ['Period', 'Transactions are selected by creation date (inclusive), not booking/service dates. Associated payment records may fall outside that period.'],
      ['Sales and purchases', 'A company sale and a customer purchase are the same order. Count once. Order totals occur in Sales; item prices occur in Sales items. Do not sum both.'],
      ['Pending records', 'Pending/requested/approved/accepted/confirmed statuses are operational states, never proof of payment.'],
      ['Real vs mock', 'Only payment records explicitly marked mock=false are real receipts. Mock and unspecified modes are never treated as real income.'],
      ['Payments', 'A payment appears once. Multi-transaction receipts are not allocated to individual transactions. Shared-company or unresolved/currency-mismatched receipts have no attributable amount. Unknown balances are blank.'],
      ['Balances', 'Recorded balance is max(transaction total minus known real paid receipts, 0). It is not a bank reconciliation. Rows without payment records have no recorded receipt; externally paid amounts are unknown. Cancelled/rejected/refunded transactions have no payable balance.'],
      ['Refunds', 'Refunded payment status, rental declared refund and cancelled transaction value are separate facts. They must not be added together. No separate refund date, partial-refund ledger or gateway refund confirmation is available.'],
      ['Deposits', 'Rental deposits are part of totalDue but are not revenue. A separate retained/released-deposit ledger is not available.'],
      ['Missing data', 'Blank means not recorded or not allocatable, not zero. Unknown customer/company names fall back to IDs. No tax, commission, gateway fee, net profit or bank balance is invented.'],
      ['Source', 'Current repository records at export time; all data sources must load successfully. No credentials or full card details are exported.'],
    ]),
  ];
  const columns: Record<string, [string, string][]> = {
    Sales: [['Number', 'Order number'], ['Company', 'Company'], ['Customer', 'Customer'], ['Created (ISO)', 'Created'], ['Status', 'Order status'], ['Subtotal', 'Subtotal'], ['Discount', 'Discount'], ['Delivery fee', 'Delivery fee'], ['Order total', 'Total'], ['Currency', 'Currency'], ['Recorded paid (real)', 'Paid'], ['Recorded paid (mock)', 'Test payments'], ['Recorded balance (known)', 'Remaining'], ['Recorded credit (known)', 'Overpaid'], ['Payment status / allocation', 'Payment note'], ['Payment references', 'Payment references'], ['Notes', 'Notes']],
    'Sales items': [['Order number', 'Order number'], ['Company', 'Company'], ['Product', 'Product'], ['Quantity', 'Quantity'], ['Unit price', 'Unit price'], ['Line total', 'Line total'], ['Currency', 'Currency']],
    Rentals: [['Number', 'Rental number'], ['Company', 'Company'], ['Customer', 'Customer'], ['Product', 'Product'], ['Status', 'Status'], ['Quantity', 'Quantity'], ['Start date', 'From'], ['End date', 'To'], ['Days', 'Days'], ['Daily unit price', 'Price per day'], ['Rent cost', 'Rent cost'], ['Delivery fee', 'Delivery fee'], ['Deposit', 'Deposit'], ['Total due', 'Total'], ['Currency', 'Currency'], ['Recorded paid (real)', 'Paid'], ['Recorded paid (mock)', 'Test payments'], ['Recorded balance (known)', 'Remaining'], ['Recorded credit (known)', 'Overpaid'], ['Returned at', 'Returned'], ['Declared return refund', 'Return refund recorded'], ['Cancellation reason', 'Cancellation reason'], ['Payment status / allocation', 'Payment note']],
    Bookings: [['Number', 'Booking number'], ['Company', 'Company'], ['Customer', 'Customer'], ['Kind', 'Type'], ['Listing', 'Service or venue'], ['Booking date', 'Date'], ['Start time', 'Start'], ['End time', 'End'], ['Guests', 'Guests'], ['Quantity', 'Quantity'], ['Quantity unit', 'Unit'], ['Booking total', 'Total'], ['Deposit included', 'Deposit'], ['Currency', 'Currency'], ['Status', 'Booking status'], ['Recorded paid (real)', 'Paid'], ['Recorded paid (mock)', 'Test payments'], ['Recorded balance (known)', 'Remaining'], ['Recorded credit (known)', 'Overpaid'], ['Payment status / allocation', 'Payment note'], ['Notes', 'Notes'], ['Rejection reason', 'Rejection reason']],
    Payments: [['Reference', 'Payment reference'], ['Customer', 'Customer'], ['Created at', 'Created'], ['Paid at', 'Paid date'], ['Method', 'Method'], ['Status', 'Status'], ['Mode', 'Real or test'], ['Full payment amount (not company allocation)', 'Full payment amount'], ['Currency', 'Currency'], ['Selected transactions', 'Related orders or bookings'], ['Amount attributable to selected scope', 'Amount for this report'], ['Attribution note', 'Note']],
    'Refunds and cancellations': [['Record type', 'Type'], ['Reference', 'Reference'], ['Company', 'Company'], ['Recorded date (see type)', 'Recorded date'], ['Status', 'Status'], ['Recorded value', 'Amount'], ['Currency', 'Currency'], ['Financial meaning', 'Note'], ['Reason / notes', 'Reason']],
  };
  const labels: Record<string, string> = {
    'Selected companies': 'Companies', 'All transaction value (includes pending/cancelled)': 'Total value - all statuses',
    'Order value excluding cancelled/rejected/refunded': 'Sales value - excluding cancelled and refunded',
    'Rental value excluding cancelled/rejected/refunded': 'Rental value - excluding cancelled and rejected',
    'Booking value excluding cancelled/rejected/refunded': 'Booking value - excluding cancelled and rejected',
    'Recorded paid receipts (real, fully in scope)': 'Paid - real payments', 'Recorded paid receipts (mock, fully in scope)': 'Paid - test payments',
    'Refunded payment records (real, fully in scope)': 'Refunded - real payments', 'Refunded payment records (mock, fully in scope)': 'Refunded - test payments',
    'Recorded balance against real receipts (known transactions only)': 'Remaining - known amounts only',
    'Transactions with unknown payment allocation': 'Transactions with an unknown paid amount',
    'Shared or mismatched-currency payment records (not attributed)': 'Payments not fully assigned to this report',
    'Cancelled/rejected/refunded transaction value': 'Cancelled, rejected and refunded value',
    'Rental deposits included in rental totals (not revenue)': 'Rental deposits - already included in totals',
    'Shared payment: amount not allocated to this transaction': 'Shared payment - paid amount unknown',
    'Entire payment belongs to the selected scope; counted once': 'Included once',
    'Shared across scopes, unresolved targets or currency mismatch; no amount attributed': 'Shared or unmatched payment - report amount unknown',
  };
  const short = (value: ReportCell): ReportCell => typeof value === 'string' ? labels[value] ?? value : value;
  return sheets.map(s => {
    if (s.name === 'Summary') return { name: s.name, headerRow: 5, rows: [['Company', scope.title], ['From', scope.from || 'All dates'], ['To', scope.to || 'All dates'], ['Exported', scope.generatedAt.slice(0, 10)], ['Description', 'Currency', 'Amount or count'], ...summary.map(row => row.map(short))] };
    if (s.name === 'Notes') return { name: 'Notes', headerRow: 1, rows: [['Term', 'Meaning'], ['Period', 'The date filter uses the transaction creation date. Related payments can have later dates.'], ['Paid', 'Real payments recorded as paid. Test payments are separate.'], ['Remaining', 'Total minus known real payments. Blank means unknown or not payable.'], ['Shared payment', 'A payment covering several transactions is listed once. Unknown shares stay blank.'], ['Refunds', 'A cancelled order is not proof of a refund. A rental return refund is not added to payment refunds.'], ['Deposits', 'Included in rental totals. Do not add deposits again or treat them as revenue.'], ['Blank cells', 'Not recorded or unknown. Financial values are not invented.']] };
    const chosen = columns[s.name]; const headers = s.rows[4];
    return { name: s.name, headerRow: 1, rows: [chosen.map(c => c[1]), ...s.rows.slice(5).map(row => chosen.map(c => short(row[headers.indexOf(c[0])])))] };
  });
}
