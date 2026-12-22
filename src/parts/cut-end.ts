import type { WidthMethod } from '@opentui/core';
import { columnsOf, ELLIPSIS, headOf } from '../columns.ts';

// Cuts the end of a text that is wider than `width` terminal columns. `truncate` of OpenTUI cuts the middle.
export function cutEnd(text: string, width: number, widthMethod: WidthMethod): string {
  if (columnsOf(text, widthMethod) <= width) {
    return text;
  }
  const room = width - columnsOf(ELLIPSIS, widthMethod);
  return room < 0 ? '' : headOf(text, room, widthMethod) + ELLIPSIS;
}
