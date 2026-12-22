import type { Label } from '../../parts/label.ts';
import type { Glyph } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ServerState, ShownServer } from './server-list.ts';

// The mark of each state. The glyphs need a Nerd Font.
const STATE_MARKS: Readonly<Record<ServerState, (theme: SidebarTheme) => Glyph>> = {
  connected: ({ text }) => ({ glyph: '\u{F05E1}', color: text.feedback.success.base }),
  needs_auth: ({ text }) => ({ glyph: '\u{F0028}', color: text.feedback.warning.base }),
  pending: ({ text }) => ({ glyph: '\u{F043E}', color: text.feedback.warning.base }),
  failed: ({ text }) => ({ glyph: '\u{F0159}', color: text.feedback.error.base }),
  disabled: ({ text }) => ({ glyph: '\u{F0377}', color: text.faint }),
};

// The text of each state. A connected server shows its count of calls.
export const STATE_TEXTS: Readonly<Record<Exclude<ServerState, 'connected'>, string>> = {
  needs_auth: 'sign in',
  pending: 'connecting',
  failed: 'failed',
  disabled: 'off',
};

export const stateMark = (state: ServerState, theme: SidebarTheme): Glyph =>
  STATE_MARKS[state](theme);

// The text at the right of a server with a row of its own. The text of a state has the color of the mark of the state.
export const stateText = ({ state, calls }: ShownServer, theme: SidebarTheme): Label =>
  state === 'connected'
    ? { text: `×${calls.count}`, color: theme.text.muted }
    : { text: STATE_TEXTS[state], color: stateMark(state, theme).color };
