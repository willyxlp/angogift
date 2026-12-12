import { randomInt } from 'crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function orderNumber(): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `AG-${s}`;
}

export function deliveryCode(): string {
  return String(randomInt(0, 10000)).padStart(4, '0');
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** Normalises Angolan phone numbers to +244XXXXXXXXX. */
export function normalisePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('244') && digits.length === 12) return `+${digits}`;
  if (digits.length === 9 && digits.startsWith('9')) return `+244${digits}`;
  return raw.startsWith('+') ? `+${digits}` : `+${digits}`;
}
