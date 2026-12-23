import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useTheme } from '../../parts/context.ts';
import type { OpenState } from '../../parts/long-list.tsx';
import { LongList } from '../../parts/long-list.tsx';
import { MARK_COLUMNS } from '../../parts/mark.tsx';
import { useToggleClick } from '../../parts/toggle-click.ts';
import type { RowLimit } from '../../settings/row-limit.ts';
import type { ShownServer } from './server-list.ts';
import { ServerRow } from './server-row.tsx';
import { ToolRow } from './tool-row.tsx';

// A server with a row of its own. While it is open, its full error text and its tools are below its name. A left click on
// the row of a server with no error text and no call does nothing.
export function ServerItem(props: {
  readonly server: ShownServer;
  // The number of tools that the closed list of the tools shows.
  readonly rowLimit: RowLimit;
  readonly open: boolean;
  readonly onToggle: () => void;
  // The state of the full list of the tools.
  readonly toolList: OpenState;
}): JSX.Element {
  const theme = useTheme();
  const canOpen = (): boolean =>
    props.server.error !== undefined || props.server.calls.tools.length > 0;
  const onToggle = useToggleClick(() => {
    if (canOpen()) {
      props.onToggle();
    }
  });
  return (
    <>
      <box width="100%" onMouseDown={onToggle}>
        <ServerRow server={props.server} open={canOpen() ? props.open : undefined} />
      </box>
      <Show when={props.open && canOpen()}>
        <box width="100%" paddingLeft={MARK_COLUMNS}>
          <Show when={props.server.error}>
            {(error: () => string): JSX.Element => (
              <text wrapMode="word" fg={theme.text.muted}>
                {error()}
              </text>
            )}
          </Show>
          <LongList
            each={props.server.calls.tools}
            idOf={({ name }) => name}
            limit={props.rowLimit}
            state={props.toolList}
          >
            {(tool): JSX.Element => <ToolRow tool={tool()} />}
          </LongList>
        </box>
      </Show>
    </>
  );
}
