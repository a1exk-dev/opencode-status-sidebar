import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { OtherServer } from './server-list.ts';
import { STATE_TEXTS, stateMark } from './server-states.ts';

// The parts at the right, for example `user · off`. `·` shows only between 2 parts.
function detailsOf({ source, state }: OtherServer, { text }: SidebarTheme): ReadonlyArray<Label> {
  const last: ReadonlyArray<Label> =
    state === 'disabled' ? [{ text: STATE_TEXTS.disabled, color: text.faint }] : [];
  return source === undefined
    ? last
    : [{ text: last.length > 0 ? `${source} ·` : source, color: text.muted }, ...last];
}

// A server that is not used: the mark of its state, its name in the muted color, and the source of its config.
export function OtherServerRow(props: { readonly server: OtherServer }): JSX.Element {
  const parts = useParts();
  return (
    <ListRow
      mark={stateMark(props.server.state, parts.theme)}
      name={{ text: props.server.name, color: parts.theme.text.muted }}
      detail={detailsOf(props.server, parts.theme)}
      detailGap=" "
    />
  );
}
