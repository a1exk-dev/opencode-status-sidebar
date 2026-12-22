import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { STILL_GLYPH } from './clock.ts';
import type { Parts } from './context.ts';
import { useParts } from './context.ts';

// A glyph and its color. A Sidebar plugin can give its own, for example for the source of a skill.
export type Glyph = { readonly glyph: string; readonly color: RGBA };

// The states of an item. Only the mark of `in-progress` moves. `in-progress-still` is an item in progress while opencode
// does not work on it.
export type State = 'done' | 'waiting' | 'failed' | 'off' | 'in-progress' | 'in-progress-still';

// The mark of an item: a state, or a glyph of the Sidebar plugin.
export type ItemMark = State | Glyph;

// The glyphs need a Nerd Font.
const STATE_GLYPHS: Readonly<Record<State, (parts: Parts) => Glyph>> = {
  done: ({ theme }) => ({ glyph: '\u{F0133}', color: theme.text.feedback.success.base }),
  waiting: ({ theme }) => ({ glyph: '\u{F0130}', color: theme.text.faint }),
  failed: ({ theme }) => ({ glyph: '\u{F0159}', color: theme.text.feedback.error.base }),
  off: ({ theme }) => ({ glyph: '\u{F0377}', color: theme.text.faint }),
  'in-progress': ({ theme, clock }) => ({
    glyph: clock.glyph(),
    color: theme.text.feedback.warning.base,
  }),
  'in-progress-still': ({ theme }) => ({
    glyph: STILL_GLYPH,
    color: theme.text.feedback.warning.base,
  }),
};

// The glyph and the color that a mark shows now. The glyph of `in-progress` changes with the clock.
export function glyphOf(mark: ItemMark, parts: Parts): Glyph {
  return typeof mark === 'string' ? STATE_GLYPHS[mark](parts) : mark;
}

// A terminal can draw a Nerd Font glyph wider than its 1 column. The spaces keep the glyph off the text after it.
export const GAP = '  ';

// The columns before the name of an item: the mark and its gap.
export const MARK_COLUMNS = 1 + GAP.length;

// The mark of a state, or a glyph of the Sidebar plugin, with 2 spaces after it.
export function Mark(props: { readonly mark: ItemMark }): JSX.Element {
  const parts = useParts();
  const glyph = (): Glyph => glyphOf(props.mark, parts);
  parts.clock.holdWhile(() => props.mark === 'in-progress');
  return (
    <text flexShrink={0} wrapMode="none" fg={glyph().color}>
      {glyph().glyph + GAP}
    </text>
  );
}
