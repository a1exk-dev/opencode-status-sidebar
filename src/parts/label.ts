import type { RGBA } from '@opentui/core';

// A text and its color.
export type Label = { readonly text: string; readonly color: RGBA };

// A text that a shared part draws. The shared part gives a string its default color.
export type LabelText = string | Label;

export const labelOf = (text: LabelText, color: RGBA): Label =>
  typeof text === 'string' ? { text, color } : text;

const isList = (texts: LabelText | ReadonlyArray<LabelText>): texts is ReadonlyArray<LabelText> =>
  Array.isArray(texts);

// The labels of 1 or more texts. Each string gets `color`.
export const labelsOf = (
  texts: LabelText | ReadonlyArray<LabelText>,
  color: RGBA,
): ReadonlyArray<Label> => (isList(texts) ? texts : [texts]).map((text) => labelOf(text, color));
