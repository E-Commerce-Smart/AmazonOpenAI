// OWNER: Wadea (wadea) — the VELORA social media accounts shown in the footer.
// Paste the real address into `url` to make the footer icon a link. With an empty `url` the icon is shown but is not a link, so the footer never sends anyone to an account that does not exist.
export interface SocialLink {
  name: string;
  url: string;
  /** SVG path(s) of a simple outline icon, drawn in a 24 x 24 box. */
  icon: string[];
}

export const SOCIAL_LINKS: SocialLink[] = [
  { name: 'Facebook', url: '', icon: ['M14 8.5h2.5V5H14c-2 0-3.2 1.4-3.2 3.4V11H8.5v3.5h2.3V20h3.5v-5.5h2.3l.5-3.5h-2.8V8.9c0-.3.3-.4.7-.4z'] },
  { name: 'Instagram', url: '', icon: ['M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4z', 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z', 'M16.8 7.2h.01'] },
  { name: 'LinkedIn', url: '', icon: ['M5 10h3v9H5z', 'M6.5 5.2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z', 'M11 10h3v1.3c.5-.9 1.5-1.5 2.8-1.5 2.4 0 3.2 1.5 3.2 3.8V19h-3v-4.8c0-1.1-.4-1.8-1.4-1.8-1 0-1.6.7-1.6 1.8V19h-3z'] },
  { name: 'X', url: '', icon: ['M4.5 4h4l11 16h-4z', 'M4.5 20l6.4-7.2', 'M13.2 10.4L19.5 4'] },
  { name: 'YouTube', url: '', icon: ['M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z', 'M10 9l5 3-5 3z'] },
  { name: 'TikTok', url: '', icon: ['M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5', 'M14 4c.3 2.2 1.8 3.7 4 4'] },
  { name: 'Pinterest', url: '', icon: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', 'M10.5 20l1.6-6.5', 'M9 11.5c0-2 1.4-3.5 3.3-3.5 1.7 0 2.7 1.1 2.7 2.6 0 2-1 3.6-2.6 3.6-.9 0-1.4-.6-1.3-1.3'] },
  { name: 'WhatsApp', url: '', icon: ['M4 20l1.2-4A8 8 0 1 1 8 18.8z', 'M9.5 9c.2 2.4 2.6 4.8 5 5l1-1.2-1.8-1-.8.7c-.7-.3-1.6-1.2-1.9-1.9l.7-.8-1-1.8z'] },
];

/** The five accounts of the footer "Follow us" column, in this order. */
const FOOTER_SOCIAL_NAMES = ['Facebook', 'Instagram', 'X', 'YouTube', 'LinkedIn'];

export const FOOTER_SOCIAL_LINKS: SocialLink[] = FOOTER_SOCIAL_NAMES.map(
  (name) => SOCIAL_LINKS.find((link) => link.name === name) as SocialLink,
);

/** Footer bottom-bar links. An empty `path` shows the words without a link until that page exists. */
export interface LegalLink {
  label: string;
  path: string;
}

export const LEGAL_LINKS: LegalLink[] = [
  { label: 'Privacy Policy', path: '' },
  { label: 'Terms of Service', path: '' },
];
