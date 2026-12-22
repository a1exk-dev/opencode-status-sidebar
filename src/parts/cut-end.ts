import type { WidthMethod } from '@opentui/core';
import { columnsOf } from '../columns.ts';

const ELLIPSIS = '…';
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// Cuts the end of a text that is wider than `width` terminal columns. `truncate` of OpenTUI cuts the middle.
export function cutEnd(text: string, width: number, widthMethod: WidthMethod): string {
  if (columnsOf(text, widthMethod) <= width) {
    return text;
  }
  const room = width - columnsOf(ELLIPSIS, widthMethod);
  if (room < 0) {
    return '';
  }
  let start = '';
  let used = 0;
  for (const { segment } of graphemes.segment(text)) {
    used += columnsOf(segment, widthMethod);
    if (used > room) {
      break;
    }
    start += segment;
  }
  return start + ELLIPSIS;
}
