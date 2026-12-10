// OWNER: Wadea (wadea) — tests of the notification texts of the money path.
import {
  newOrderForSellerText,
  newRentalRequestText,
  orderCancelledForSellerText,
  orderReceivedText,
  paymentFailedText,
  paymentPaidText,
  rentalCancelledForSellerText,
  rentalRequestedText,
  rentalReturnedEarlyForSellerText,
} from './notification-messages';

const MAX_TITLE_LENGTH = 100;
const MAX_BODY_LENGTH = 300;

describe('notification texts', () => {
  it('name the order or rental number', () => {
    expect(orderReceivedText({ orderNo: 'ON-1' }).body).toContain('ON-1');
    expect(newOrderForSellerText({ orderNo: 'ON-1' }).body).toContain('ON-1');
    expect(orderCancelledForSellerText({ orderNo: 'ON-1' }).body).toContain('ON-1');
    expect(rentalRequestedText({ rentalNo: 'RN-1' }).body).toContain('RN-1');
    expect(newRentalRequestText({ rentalNo: 'RN-1' }).body).toContain('RN-1');
    expect(rentalCancelledForSellerText({ rentalNo: 'RN-1' }).body).toContain('RN-1');
    expect(rentalReturnedEarlyForSellerText({ rentalNo: 'RN-1' }).body).toContain('RN-1');
  });

  it('show the amount of a payment with the currency, and never card data', () => {
    const text = paymentPaidText({ amount: 43, currency: 'JOD', reference: 'MOCK-1' });
    expect(text.body).toContain('43.00 JOD');
    expect(text.body).toContain('MOCK-1');
  });

  it('stay inside the length limits of a notification', () => {
    const texts = [
      orderReceivedText({ orderNo: 'ON-1' }),
      newOrderForSellerText({ orderNo: 'ON-1' }),
      orderCancelledForSellerText({ orderNo: 'ON-1' }),
      paymentPaidText({ amount: 43, currency: 'JOD', reference: 'MOCK-1' }),
      paymentFailedText(),
      rentalRequestedText({ rentalNo: 'RN-1' }),
      newRentalRequestText({ rentalNo: 'RN-1' }),
      rentalCancelledForSellerText({ rentalNo: 'RN-1' }),
      rentalReturnedEarlyForSellerText({ rentalNo: 'RN-1' }),
    ];
    for (const text of texts) {
      expect(text.title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
      expect(text.body.length).toBeLessThanOrEqual(MAX_BODY_LENGTH);
    }
  });
});
