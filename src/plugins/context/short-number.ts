// The first number that `k` shows as 1000, so it uses `M`.
const MILLIONS_FROM = 999_500;

// A number of tokens in a short form, for example `940`, `18.4k`, `124k`, or `1.2M`.
export function shortNumber(tokens: number): string {
  if (tokens < 1000) {
    return String(tokens);
  }
  const [value, unit] = tokens < MILLIONS_FROM ? [tokens / 1000, 'k'] : [tokens / 1_000_000, 'M'];
  // A number has no trailing zero as text, so a decimal of 0 does not show.
  return `${value < 100 ? Math.round(value * 10) / 10 : Math.round(value)}${unit}`;
}
