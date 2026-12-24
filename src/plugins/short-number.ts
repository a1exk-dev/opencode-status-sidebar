// The first number that `k` shows as 1000, so it uses `M`.
const MILLIONS_FROM = 999_500;

// The short form of a whole number, for example `940`, `18.4k`, `124k`, or `1.2M`.
export function shortNumber(amount: number): string {
  if (amount < 1000) {
    return String(amount);
  }
  const [value, unit] = amount < MILLIONS_FROM ? [amount / 1000, 'k'] : [amount / 1_000_000, 'M'];
  // A number has no trailing zero as text, so a decimal of 0 does not show.
  return `${value < 100 ? Math.round(value * 10) / 10 : Math.round(value)}${unit}`;
}
