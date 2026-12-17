const SUFFIXES = ['', 'K', 'M', 'B', 'T'];

/**
 * Short number display (spec "Number display"):
 * below 10,000 → whole number rounded down ("9876");
 * from 10,000 → 3 significant digits rounded down with K/M/B/T ("12.3K", "123K", "1.23M");
 * from 1e15 → e-notation ("1.23e15").
 */
export function formatNumber(n: number): string {
  if (Number.isNaN(n)) return '0';
  if (n < 0) return '-' + formatNumber(-n);
  if (n === Infinity) return '∞';
  if (n < 10000) return String(Math.floor(n));

  // Exponent e and the first 3 digits k (100..999), rounded down.
  let e = Math.floor(Math.log10(n));
  let k = Math.floor(n / 10 ** (e - 2));
  if (k >= 1000) {
    e++;
    k = Math.floor(n / 10 ** (e - 2));
  } else if (k < 100) {
    e--;
    k = Math.floor(n / 10 ** (e - 2));
  }
  const digits = String(k);

  if (e >= 15) return `${digits[0]}.${digits.slice(1)}e${e}`;

  const group = Math.floor(e / 3);
  const intDigits = e - group * 3 + 1; // 1, 2 or 3
  const mantissa = intDigits === 3 ? digits : `${digits.slice(0, intDigits)}.${digits.slice(intDigits)}`;
  return mantissa + SUFFIXES[group]!;
}
