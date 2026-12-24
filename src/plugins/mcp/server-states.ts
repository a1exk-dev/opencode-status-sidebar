import type { McpServer } from '../../host.ts';
import type { Label } from '../../parts/label.ts';
import type { Glyph } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ServerCalls } from './server-calls.ts';

export type ServerState = McpServer['status']['status'];

type StateRule = {
  // The servers with a problem are first in the list.
  readonly problem: boolean;
  // The position of the state in the folded title row. A server in such a state has a row of its own, also with no call. It is
  // undefined for a state with no item in the title row.
  readonly tallyPosition: number | undefined;
};

export const STATE_RULES: Readonly<Record<ServerState, StateRule>> = {
  failed: { problem: true, tallyPosition: 0 },
  needs_auth: { problem: true, tallyPosition: 1 },
  pending: { problem: false, tallyPosition: 2 },
  connected: { problem: false, tallyPosition: undefined },
  disabled: { problem: false, tallyPosition: undefined },
};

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
export const stateText = (
  { state, calls }: { readonly state: ServerState; readonly calls: ServerCalls },
  theme: SidebarTheme,
): Label =>
  state === 'connected'
    ? { text: `×${calls.count}`, color: theme.text.muted }
    : { text: STATE_TEXTS[state], color: stateMark(state, theme).color };
