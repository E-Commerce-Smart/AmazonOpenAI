import type { EmailData, EmailTemplate, MailMessage } from './email-types';

type Language = 'en' | 'ar';

interface TemplateText {
  subject: string;
  /** Lines of the e-mail. {{name}} is replaced with data.name. */
  lines: string[];
}

const SIGNATURE: Record<Language, string> = {
  en: 'Smart Event Platform',
  ar: 'منصة الفعاليات الذكية',
};

const GREETING: Record<Language, string> = {
  en: 'Hello {{name}},',
  ar: 'مرحباً {{name}}،',
};

// Every template has an English and an Arabic text. Placeholders: {{orderNo}}, {{total}}, ...
const TEXTS: Record<EmailTemplate, Record<Language, TemplateText>> = {
  welcome: {
    en: { subject: 'Welcome to Smart Event Platform', lines: ['Your account was created. Your account may need approval before you can use every feature.'] },
    ar: { subject: 'أهلاً بك في منصة الفعاليات الذكية', lines: ['تم إنشاء حسابك. قد يحتاج حسابك إلى موافقة قبل استخدام جميع الميزات.'] },
  },
  'account-approved': {
    en: { subject: 'Your account was approved', lines: ['Good news: your account was approved. You can now log in and use the platform.'] },
    ar: { subject: 'تمت الموافقة على حسابك', lines: ['خبر سار: تمت الموافقة على حسابك. يمكنك الآن تسجيل الدخول واستخدام المنصة.'] },
  },
  'account-rejected': {
    en: { subject: 'Your account was not approved', lines: ['We are sorry, your account was not approved.', 'Reason: {{reason}}'] },
    ar: { subject: 'لم تتم الموافقة على حسابك', lines: ['نأسف، لم تتم الموافقة على حسابك.', 'السبب: {{reason}}'] },
  },
  'order-confirmation': {
    en: { subject: 'Order {{orderNo}} confirmed', lines: ['Thank you for your order {{orderNo}}.', 'Total: {{total}}'] },
    ar: { subject: 'تم تأكيد الطلب {{orderNo}}', lines: ['شكراً لطلبك {{orderNo}}.', 'المجموع: {{total}}'] },
  },
  'rental-update': {
    en: { subject: 'Rental {{rentalNo}} update', lines: ['Your rental {{rentalNo}} has a new status: {{status}}.'] },
    ar: { subject: 'تحديث الإيجار {{rentalNo}}', lines: ['حالة إيجارك {{rentalNo}} الجديدة: {{status}}.'] },
  },
  'booking-update': {
    en: { subject: 'Booking {{bookingNo}} update', lines: ['Your booking {{bookingNo}} has a new status: {{status}}.'] },
    ar: { subject: 'تحديث الحجز {{bookingNo}}', lines: ['حالة حجزك {{bookingNo}} الجديدة: {{status}}.'] },
  },
  'quote-received': {
    en: { subject: 'You received a new quote', lines: ['A new quote {{quoteNo}} was sent to you.', 'Amount: {{amount}}'] },
    ar: { subject: 'وصلك عرض سعر جديد', lines: ['تم إرسال عرض السعر {{quoteNo}} إليك.', 'المبلغ: {{amount}}'] },
  },
  'contact-reply': {
    en: { subject: 'Reply to your message', lines: ['Thank you for contacting us. Our reply:', '{{reply}}'] },
    ar: { subject: 'رد على رسالتك', lines: ['شكراً لتواصلك معنا. ردنا:', '{{reply}}'] },
  },
};

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Replaces {{key}} with the value of data[key]. A missing value becomes an empty text. */
export function fillPlaceholders(text: string, data: EmailData): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => String(data[key] ?? ''));
}

export function pickLanguage(data: EmailData): Language {
  return data['lang'] === 'ar' ? 'ar' : 'en';
}

/** Builds the subject, the plain text and the HTML of one e-mail. */
export function renderEmail(template: EmailTemplate, to: string, data: EmailData): MailMessage {
  const language = pickLanguage(data);
  const text = TEXTS[template][language];
  const dataWithName: EmailData = { ...data, name: data['name'] ?? '' };

  const subject = fillPlaceholders(text.subject, dataWithName);
  const lines = [GREETING[language], ...text.lines].map((line) => fillPlaceholders(line, dataWithName));
  const plainText = [...lines, '', SIGNATURE[language]].join('\n');

  const direction = language === 'ar' ? 'rtl' : 'ltr';
  const htmlLines = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  const html = `<div dir="${direction}" style="font-family: Arial, sans-serif">${htmlLines}<p><b>${escapeHtml(SIGNATURE[language])}</b></p></div>`;

  return { to, subject, text: plainText, html };
}
