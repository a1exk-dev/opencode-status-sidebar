import type { WidthMethod } from '@opentui/core';
import { columnsOf, ELLIPSIS, headOf, tailOf } from '../columns.ts';

// Gives a text that fits `width` terminal columns with no change. For each other text, `shorten` gets the columns that
// stay next to the ellipsis.
function cut(
  text: string,
  width: number,
  widthMethod: WidthMethod,
  shorten: (room: number) => string,
): string {
  if (columnsOf(text, widthMethod) <= width) {
    return text;
  }
  const room = width - columnsOf(ELLIPSIS, widthMethod);
  return room < 0 ? '' : shorten(room);
}

// Cuts the start of a text that is wider than `width` terminal columns.
export function cutStart(text: string, width: number, widthMethod: WidthMethod): string {
  return cut(text, width, widthMethod, (room) => ELLIPSIS + tailOf(text, room, widthMethod));
}

// Cuts the end of a text that is wider than `width` terminal columns. No space stays before the ellipsis. `truncate` of OpenTUI cuts the middle.
export function cutEnd(text: string, width: number, widthMethod: WidthMethod): string {
  return cut(
    text,
    width,
    widthMethod,
    (room) => headOf(text, room, widthMethod).trimEnd() + ELLIPSIS,
  );
}
