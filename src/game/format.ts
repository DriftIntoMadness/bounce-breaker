/** Letter for each group of 1000: 1A = 1,000; 1B = 1,000A; ... 1Z = 1,000Y (= 1e78). */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Short number display (owner, 2026-12-18: alphabet units instead of K/M/B/T and e-notation):
 * below 1,000 → whole number rounded down ("999");
 * from 1,000 → 3 significant digits rounded down with a letter, every letter is 1,000 of the
 * one before it ("1.00A" = 1,000, "12.3A", "123A", "1.00B" = 1,000,000, ... "999Z");
 * from 1,000Z (1e81, not expected in play) → e-notation ("1.00e81") so nothing ever breaks.
 */
export function formatNumber(n: number): string {
  if (Number.isNaN(n)) return '0';
  if (n < 0) return '-' + formatNumber(-n);
  if (n === Infinity) return '∞';
  if (n < 1000) return String(Math.floor(n));

  // Exponent e and the first 3 digits, rounded down. toExponential() gives the shortest digits
  // that name this number ("1e+75"), so exact powers of ten never drift to "999" of the letter
  // below (log10/division, or 16 fixed digits, would show 1e75 as "999X").
  const s = n.toExponential(); // "d.ddd…e+X" or "de+X"
  const at = s.indexOf('e');
  const e = Number(s.slice(at + 1));
  const digits = (s[0]! + s.slice(2, at) + '00').slice(0, 3);

  const group = Math.floor(e / 3); // 1 = A, 2 = B, ... 26 = Z
  if (group > LETTERS.length) return `${digits[0]}.${digits.slice(1)}e${e}`;

  const intDigits = e - group * 3 + 1; // 1, 2 or 3
  const mantissa = intDigits === 3 ? digits : `${digits.slice(0, intDigits)}.${digits.slice(intDigits)}`;
  return mantissa + LETTERS[group - 1]!;
}
