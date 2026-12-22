import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import type { SidebarTheme } from '../sidebar/theme.ts';
import { useParts } from './context.ts';

// A glyph and its color. A Sidebar plugin can give its own, for example for the source of a skill.
export type Glyph = { readonly glyph: string; readonly color: RGBA };

// The states whose marks do not move.
export type State = 'done' | 'waiting' | 'failed' | 'off';

// The glyphs need a Nerd Font.
const STATE_GLYPHS: Readonly<Record<State, (theme: SidebarTheme) => Glyph>> = {
  done: (theme) => ({ glyph: '\u{F0133}', color: theme.text.feedback.success.base }),
  waiting: (theme) => ({ glyph: '\u{F0130}', color: theme.text.faint }),
  failed: (theme) => ({ glyph: '\u{F0159}', color: theme.text.feedback.error.base }),
  off: (theme) => ({ glyph: '\u{F0377}', color: theme.text.faint }),
};

// A terminal can draw a Nerd Font glyph wider than its 1 column. The spaces keep the glyph off the text after it.
const GAP = '  ';

// The mark of a state, or a glyph of the Sidebar plugin, with 2 spaces after it.
export function Mark(props: { readonly mark: State | Glyph }): JSX.Element {
  const parts = useParts();
  const glyph = (): Glyph =>
    typeof props.mark === 'string' ? STATE_GLYPHS[props.mark](parts.theme) : props.mark;
  return (
    <text flexShrink={0} wrapMode="none" fg={glyph().color}>
      {glyph().glyph + GAP}
    </text>
  );
}
