/**
 * Money helpers. All amounts are stored as integer minor units (centavos for PHP)
 * so that sums never suffer floating-point drift.
 */

export const DEFAULT_CURRENCY = 'PHP';
export const DEFAULT_LOCALE = 'en-PH';

/** Maximum amount accepted for a single record: ₱999,999,999.99 */
export const MAX_AMOUNT_MINOR = 99_999_999_999;

const formatterCache = new Map<string, Intl.NumberFormat>();

function formatter(currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${currency}|${compact}`;
  let f = formatterCache.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(DEFAULT_LOCALE, {
        style: 'currency',
        currency,
        minimumFractionDigits: compact ? 0 : 2,
        maximumFractionDigits: compact ? 1 : 2,
        ...(compact ? { notation: 'compact' as const } : {}),
      });
    } catch {
      f = new Intl.NumberFormat(DEFAULT_LOCALE, { style: 'currency', currency: DEFAULT_CURRENCY });
    }
    formatterCache.set(key, f);
  }
  return f;
}

export function formatMoney(
  amountMinor: number,
  currency: string = DEFAULT_CURRENCY,
  opts: { compact?: boolean; signed?: boolean; hidden?: boolean } = {},
): string {
  if (opts.hidden) return `${currencySymbol(currency)} ••••••`;
  const value = amountMinor / 100;
  const text = formatter(currency, !!opts.compact).format(Math.abs(value));
  if (amountMinor < 0) return `-${text}`;
  if (opts.signed && amountMinor > 0) return `+${text}`;
  return text;
}

export function currencySymbol(currency: string = DEFAULT_CURRENCY): string {
  if (currency === 'PHP') return '₱';
  try {
    const parts = formatter(currency, false).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

export type ParseResult = { ok: true; minor: number } | { ok: false; reason: 'empty' | 'invalid' | 'precision' | 'too_large' };

/**
 * Parse user input like "1,234.5" into minor units using string arithmetic only.
 * Rejects negative numbers, exponents, more than 2 decimals and multiple dots.
 */
export function parseAmountToMinor(input: string): ParseResult {
  const cleaned = input.replace(/[,\s₱]/g, '');
  if (cleaned === '') return { ok: false, reason: 'empty' };
  if (!/^\d*(\.\d*)?$/.test(cleaned) || cleaned === '.') return { ok: false, reason: 'invalid' };
  const [whole = '0', frac = ''] = cleaned.split('.');
  if (frac.length > 2) return { ok: false, reason: 'precision' };
  const wholeDigits = whole.replace(/^0+(?=\d)/, '') || '0';
  if (wholeDigits.length > 9) return { ok: false, reason: 'too_large' };
  const minor = Number(wholeDigits) * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(minor)) return { ok: false, reason: 'invalid' };
  if (minor > MAX_AMOUNT_MINOR) return { ok: false, reason: 'too_large' };
  return { ok: true, minor };
}

/** Render minor units back into an editable input string ("1234.50"). */
export function minorToInput(minor: number | null | undefined): string {
  if (minor == null) return '';
  const whole = Math.trunc(minor / 100);
  const frac = Math.abs(minor % 100);
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`;
}

/** Sanitize keystrokes for an amount field: digits, one dot, max 2 decimals. */
export function sanitizeAmountInput(text: string): string {
  let out = text.replace(/[^\d.]/g, '');
  const firstDot = out.indexOf('.');
  if (firstDot !== -1) {
    out = out.slice(0, firstDot + 1) + out.slice(firstDot + 1).replace(/\./g, '');
    const [w, f] = out.split('.');
    out = `${w}.${(f ?? '').slice(0, 2)}`;
  }
  return out.slice(0, 13);
}

/** Integer percentage helper; returns null when the denominator is 0/absent. */
export function percent(part: number, whole: number | null | undefined): number | null {
  if (!whole || whole <= 0) return null;
  return (part / whole) * 100;
}
