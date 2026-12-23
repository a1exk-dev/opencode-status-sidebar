import type { JSX } from '@opentui/solid';
import { useTheme } from '../../parts/context.ts';
import type { LabelText } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { OtherServer } from './server-list.ts';
import { STATE_TEXTS, stateMark } from './server-states.ts';

// `off` for a disabled server, or the tool count. The agent gets no tool of a disabled server.
function lastPartOf(
  { state, toolCount }: OtherServer,
  { text }: SidebarTheme,
): ReadonlyArray<LabelText> {
  if (state === 'disabled') {
    return [{ text: STATE_TEXTS.disabled, color: text.faint }];
  }
  return toolCount === undefined ? [] : [toolCount === 1 ? '1 tool' : `${toolCount} tools`];
}

// The parts at the right, for example `project · 23 tools`. `·` shows only between 2 parts.
function detailsOf(server: OtherServer, theme: SidebarTheme): ReadonlyArray<LabelText> {
  const { source } = server;
  const last = lastPartOf(server, theme);
  return source === undefined ? last : [last.length > 0 ? `${source} ·` : source, ...last];
}

// A server in the list below `not used`: the mark of its state, its name in the muted color, the source of its config, and
// its tool count.
export function OtherServerRow(props: { readonly server: OtherServer }): JSX.Element {
  const theme = useTheme();
  return (
    <ListRow
      mark={stateMark(props.server.state, theme)}
      name={{ text: props.server.name, color: theme.text.muted }}
      detail={detailsOf(props.server, theme)}
      detailGap=" "
    />
  );
}
