import type { WidthMethod } from '@opentui/core';
import { measureEditText } from '@opentui/core';

// The number of terminal columns of a text. `widthMethod` is the method of the renderer, so the text has the same width
// here and on the screen.
export function columnsOf(text: string, widthMethod: WidthMethod): number {
  return measureEditText(text, { widthMethod });
}
