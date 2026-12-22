import type { WidthMethod } from '@opentui/core';
import { measureEditText } from '@opentui/core';

// The number of terminal columns of a text. `widthMethod` is the method of the renderer, so the text has the same width
// here and on the screen.
export function columnsOf(text: string, widthMethod: WidthMethod): number {
  return measureEditText(text, { widthMethod });
}

// The mark in the place of the text that a cut removes.
export const ELLIPSIS = '…';

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const segmentsOf = (text: string): Array<string> =>
  Array.from(graphemes.segment(text), ({ segment }) => segment);

// The number of the first segments that fit `width` terminal columns.
function countThatFits(
  segments: ReadonlyArray<string>,
  width: number,
  widthMethod: WidthMethod,
): number {
  let used = 0;
  const next = segments.findIndex((segment) => {
    used += columnsOf(segment, widthMethod);
    return used > width;
  });
  return next === -1 ? segments.length : next;
}

// The longest start of a text that fits `width` terminal columns. It does not break a wide character.
export function headOf(text: string, width: number, widthMethod: WidthMethod): string {
  const segments = segmentsOf(text);
  return segments.slice(0, countThatFits(segments, width, widthMethod)).join('');
}

// The longest end of a text that fits `width` terminal columns. It does not break a wide character.
export function tailOf(text: string, width: number, widthMethod: WidthMethod): string {
  const segments = segmentsOf(text);
  const count = countThatFits(segments.toReversed(), width, widthMethod);
  return segments.slice(segments.length - count).join('');
}
