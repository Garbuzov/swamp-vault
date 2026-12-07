const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?';

export interface PasswordOptions {
  length?: number;
  symbols?: boolean;
}

export function generatePassword(options: PasswordOptions = {}): string {
  const length = Math.min(128, Math.max(8, options.length ?? 20));
  const symbols = options.symbols ?? true;
  const alphabet = UPPER + LOWER + DIGITS + (symbols ? SYMBOLS : '');

  const required = [pick(UPPER), pick(LOWER), pick(DIGITS)];
  if (symbols) required.push(pick(SYMBOLS));

  const rest = Array.from({ length: Math.max(0, length - required.length) }, () => pick(alphabet));
  return shuffle([...required, ...rest]).join('');
}

function pick(alphabet: string): string {
  return alphabet.charAt(randomIndex(alphabet.length));
}

/** Rejection sampling keeps the distribution uniform (no modulo bias). */
function randomIndex(bound: number): number {
  const limit = Math.floor(256 / bound) * bound;
  const buffer = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0];
    if (value < limit) return value % bound;
  }
}

function shuffle(items: string[]): string[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const swap = items[i];
    items[i] = items[j];
    items[j] = swap;
  }
  return items;
}
