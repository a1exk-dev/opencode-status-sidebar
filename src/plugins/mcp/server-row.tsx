import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import { toggleSign } from '../../parts/sign-row.tsx';
import type { ShownServer } from './server-list.ts';
import { stateMark, stateText } from './server-states.ts';

// The sign of a server that does not open. The texts of all rows then end in one column.
const NO_SIGN = ' ';

// The row of a server: the mark of its state, its name, the text of its state, and the sign for a click. While a call of the
// server runs, the mark of the work in progress replaces the mark of the state.
export function ServerRow(props: {
  readonly server: ShownServer;
  // It is undefined for a server that does not open.
  readonly open: boolean | undefined;
}): JSX.Element {
  const parts = useParts();
  const sign = (): string => (props.open === undefined ? NO_SIGN : toggleSign(props.open));
  return (
    <ListRow
      mark={props.server.calls.progress ?? stateMark(props.server.state, parts.theme)}
      name={{ text: props.server.name, color: parts.theme.text.base }}
      detail={[
        stateText(props.server, parts.theme),
        { text: sign(), color: parts.theme.text.muted },
      ]}
    />
  );
}
