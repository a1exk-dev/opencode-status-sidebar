import type { JSX } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
import { ClosedList } from '../../parts/closed-list.tsx';
import { useParts } from '../../parts/context.ts';
import { LongList } from '../../parts/long-list.tsx';
import { OtherServerRow } from './other-server-row.tsx';
import { ServerItem } from './server-item.tsx';
import type { ServerList, ShownServer } from './server-list.ts';

// The servers with a row of their own, or a text when there is no such server. An absent server list does not tell that
// there is no server. The other servers are in a closed list below them.
export function Body(props: {
  readonly list: ServerList;
  // The number of items that each long list shows before `↓ more`.
  readonly rowLimit: number;
  // Runs each time the user opens the list of the other servers.
  readonly onOpenOthers: () => void;
}): JSX.Element {
  const parts = useParts();
  // The names of the open servers. Each server starts folded, and the Plugin does not store this state.
  const [openNames, setOpenNames] = createSignal<ReadonlySet<string>>(new Set());
  // The names of the servers with the full list of the tools. A row goes away while its server is below the row limit, so the
  // row cannot keep this state.
  const [fullNames, setFullNames] = createSignal<ReadonlySet<string>>(new Set());
  // `symmetricDifference` adds an absent name and removes a present name.
  const toggle = (name: string): void => {
    setOpenNames(openNames().symmetricDifference(new Set([name])));
    // The list of the tools starts closed each time the user opens the server.
    setFullNames(fullNames().difference(new Set([name])));
  };
  const toggleTools = (name: string): void => {
    setFullNames(fullNames().symmetricDifference(new Set([name])));
  };
  // Each change of the calls gives new server objects. The names are the keys of the rows, so a row and its list of tools stay.
  const names = (): ReadonlyArray<string> => props.list.shown.map(({ name }) => name);
  const serverOf = (name: string): ShownServer | undefined =>
    props.list.shown.find((server) => server.name === name);
  return (
    <>
      {props.list.shown.length > 0 ? (
        <LongList each={names()} limit={props.rowLimit}>
          {(name): JSX.Element => (
            <Show when={serverOf(name)}>
              {(server: () => ShownServer): JSX.Element => (
                <ServerItem
                  server={server()}
                  rowLimit={props.rowLimit}
                  open={openNames().has(name)}
                  onToggle={() => {
                    toggle(name);
                  }}
                  toolList={{
                    open: fullNames().has(name),
                    onToggle: () => {
                      toggleTools(name);
                    },
                  }}
                />
              )}
            </Show>
          )}
        </LongList>
      ) : (
        <text fg={parts.theme.text.muted}>
          {props.list.total === 0 ? 'no MCP servers' : 'no calls yet'}
        </text>
      )}
      <ClosedList
        text={`${props.list.others.length} not used`}
        each={props.list.others}
        limit={Number.POSITIVE_INFINITY}
        onOpen={props.onOpenOthers}
      >
        {(server): JSX.Element => <OtherServerRow server={server} />}
      </ClosedList>
    </>
  );
}
