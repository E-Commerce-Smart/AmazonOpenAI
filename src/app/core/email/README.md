# EmailService — how to send an e-mail (5 lines)

1. `private email = inject(EmailService);`
2. `await this.email.send({ to: user.email, template: 'welcome', data: { name: user.name } });`
3. Check the answer: `const result = await ...; if (!result.ok) { /* show result.error */ }`
4. Templates: welcome, account-approved, account-rejected, order-confirmation, rental-update, booking-update, quote-received, contact-reply. Add `lang: 'ar'` to `data` for an Arabic e-mail (default is English).
5. Never build an e-mail yourself, never put a password in the app. Sending needs a logged-in user.

| Template | Values in `data` | Who calls it |
|---|---|---|
| welcome | name | Eyad (Register) |
| account-approved | name | Alaa (admin pages) |
| account-rejected | name, reason | Alaa (admin pages) |
| order-confirmation | name, orderNo, total | Wadea (checkout) |
| rental-update | name, rentalNo, status | Wadea (rentals) |
| booking-update | name, bookingNo, status | Sara Aldoulat (bookings) |
| quote-received | name, quoteNo, amount | Sara Aldoulat (RFQ) |
| contact-reply | name, reply | Taimaa (contact) |

**Who may send what** (the server checks it and answers `{ ok: false, error }` with 403 otherwise):
- `account-approved`, `account-rejected`, `contact-reply`: only a logged-in **admin**.
- Any user: only to their **own** e-mail address (for example `welcome`, `order-confirmation`).
- An **approved company / provider**: `order-confirmation`, `rental-update`, `booking-update` and `quote-received` to customers.

Until the server function is deployed, `send()` only writes a line in the browser console and returns `{ ok: true }`.
