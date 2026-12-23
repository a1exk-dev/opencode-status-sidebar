import type { Setting } from './setting.ts';

// The number of items that a closed long list shows. With `all`, the list shows each item.
export type RowLimit = number | 'all';

const MAX = 20;

// Each Sidebar plugin with a long list declares it as `rowLimit`.
export const rowLimitSetting = (): Setting<RowLimit> => ({
  label: 'Row limit',
  help: 'The number of items that a closed list shows.',
  values: [...Array.from({ length: MAX }, (_value, index) => index + 1), 'all'],
  default: 4,
  expected: `a whole number from 1 to ${MAX}, or "all"`,
});

// Gives the row limit as the `limit` of a long list.
export const rowCount = (limit: RowLimit): number =>
  limit === 'all' ? Number.POSITIVE_INFINITY : limit;
