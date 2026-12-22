import type { Status } from './todo-list.ts';

// One part of the strip: its status and its number of columns.
type StripPart = { readonly status: Status; readonly columns: number };

export type StripParts = {
  readonly parts: ReadonlyArray<StripPart>;
  // The columns between 2 parts.
  readonly gap: number;
};

// The items of a shared column can have different statuses. The first of these statuses gives the form of the column, so the
// work in progress always shows.
const SHARED_FIRST: ReadonlyArray<Status> = ['in_progress', 'pending', 'completed', 'cancelled'];

// The parts of the strip in list order. They fill `width` columns.
export function stripParts(statuses: ReadonlyArray<Status>, width: number): StripParts {
  const count = statuses.length;
  if (count > width) {
    return { parts: sharedColumns(statuses, width), gap: 0 };
  }
  // A gap is between the parts while each part keeps 1 column or more.
  const gap = 2 * count - 1 <= width ? 1 : 0;
  const cells = width - gap * (count - 1);
  // The columns of 2 parts differ by a maximum of 1.
  const startOf = (index: number): number => Math.floor((index * cells) / count);
  return {
    parts: statuses.map((status, index) => ({
      status,
      columns: startOf(index + 1) - startOf(index),
    })),
    gap,
  };
}

// 1 part of 1 column for 1 or more items.
function sharedColumns(statuses: ReadonlyArray<Status>, width: number): ReadonlyArray<StripPart> {
  const startOf = (column: number): number => Math.floor((column * statuses.length) / width);
  return Array.from({ length: width }, (_, column) => {
    const shared = new Set(statuses.slice(startOf(column), startOf(column + 1)));
    return {
      status: SHARED_FIRST.find((status) => shared.has(status)) ?? 'pending',
      columns: 1,
    };
  });
}
