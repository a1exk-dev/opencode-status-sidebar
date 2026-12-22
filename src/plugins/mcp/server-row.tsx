import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { UsedServer } from './server-list.ts';
import { stateMark, stateText } from './server-states.ts';

// The column of the sign at the right edge. It stays empty, so that the texts of all rows end in one column.
const NO_SIGN = ' ';

// A used server: the mark of its state, its name, and the text of its state. While a call of the server runs, the mark of the
// work in progress replaces the mark of the state.
export function ServerRow(props: { readonly server: UsedServer }): JSX.Element {
  const parts = useParts();
  const text = (): Label => stateText(props.server, parts.theme);
  return (
    <ListRow
      mark={props.server.calls.progress ?? stateMark(props.server.state, parts.theme)}
      name={{ text: props.server.name, color: parts.theme.text.base }}
      detail={[text(), { text: NO_SIGN, color: parts.theme.text.muted }]}
    />
  );
}
