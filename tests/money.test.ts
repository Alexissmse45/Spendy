import { formatMoney, minorToInput, parseAmountToMinor, sanitizeAmountInput } from '@/utils/money';

describe('parseAmountToMinor', () => {
  it.each([
    ['150', 15000],
    ['150.5', 15050],
    ['150.05', 15005],
    ['1,234.99', 123499],
    ['0.10', 10],
    ['.5', 50],
    ['₱ 2,000', 200000],
  ])('parses %s', (input, expected) => {
    expect(parseAmountToMinor(input)).toEqual({ ok: true, minor: expected });
  });

  it('avoids floating point drift (0.1 + 0.2 style inputs)', () => {
    const a = parseAmountToMinor('0.1');
    const b = parseAmountToMinor('0.2');
    expect(a.ok && b.ok && a.minor + b.minor).toBe(30);
    expect(parseAmountToMinor('1.15')).toEqual({ ok: true, minor: 115 });
    expect(parseAmountToMinor('19.99')).toEqual({ ok: true, minor: 1999 });
  });

  it.each([
    ['', 'empty'],
    ['abc', 'invalid'],
    ['-5', 'invalid'],
    ['1e5', 'invalid'],
    ['1.2.3', 'invalid'],
    ['.', 'invalid'],
    ['1.234', 'precision'],
    ['1234567890', 'too_large'],
  ])('rejects %s (%s)', (input, reason) => {
    expect(parseAmountToMinor(input)).toEqual({ ok: false, reason });
  });
});

describe('formatting helpers', () => {
  it('formats PHP with two decimals', () => {
    expect(formatMoney(1850000)).toMatch(/18,500\.00/);
    expect(formatMoney(-15000)).toMatch(/^-.*150\.00/);
    expect(formatMoney(15000, 'PHP', { signed: true })).toMatch(/^\+/);
  });
  it('hides amounts in privacy mode', () => {
    expect(formatMoney(1850000, 'PHP', { hidden: true })).toBe('₱ ••••••');
  });
  it('round-trips minor units to input text', () => {
    expect(minorToInput(15050)).toBe('150.50');
    expect(minorToInput(15000)).toBe('150');
    expect(minorToInput(null)).toBe('');
  });
  it('sanitizes keystrokes', () => {
    expect(sanitizeAmountInput('12a3.456')).toBe('123.45');
    expect(sanitizeAmountInput('1..2')).toBe('1.2');
  });
});
