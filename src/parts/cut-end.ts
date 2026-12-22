import type { WidthMethod } from '@opentui/core';
import { measureEditText } from '@opentui/core';

const ELLIPSIS = '…';
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// Cuts the end of a text that is wider than `width` terminal columns. `truncate` of OpenTUI cuts the middle.
// `widthMethod` is the method of the renderer, so the text has the same width here and on the screen.
export function cutEnd(text: string, width: number, widthMethod: WidthMethod): string {
  if (measureEditText(text, { widthMethod }) <= width) {
    return text;
  }
  const room = width - measureEditText(ELLIPSIS, { widthMethod });
  if (room < 0) {
    return '';
  }
  let start = '';
  let used = 0;
  for (const { segment } of graphemes.segment(text)) {
    used += measureEditText(segment, { widthMethod });
    if (used > room) {
      break;
    }
    start += segment;
  }
  return start + ELLIPSIS;
}
