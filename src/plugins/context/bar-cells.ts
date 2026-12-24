export const sum = (values: ReadonlyArray<number>): number =>
  values.reduce((total, value) => total + value, 0);

// The number of cells of each part in a bar of `width` cells. The full width is `limit` tokens, or all tokens when they
// are above the limit. A part with tokens has 1 cell or more.
export function barCells(
  parts: ReadonlyArray<number>,
  limit: number,
  width: number,
): ReadonlyArray<number> {
  const total = sum(parts);
  const scale = Math.max(limit, total);
  const cells = parts.map((tokens) =>
    tokens === 0 ? 0 : Math.max(1, Math.round((tokens / scale) * width)),
  );
  const free = width - sum(cells);
  // The rounding can give too many cells, or too few cells for a full bar. The largest part corrects the difference.
  if (free < 0 || total >= limit) {
    const largest = parts.indexOf(Math.max(...parts));
    return cells.map((count, index) => (index === largest ? Math.max(0, count + free) : count));
  }
  return cells;
}
