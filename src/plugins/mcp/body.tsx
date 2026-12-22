import type { JSX } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
import { ClosedList } from '../../parts/closed-list.tsx';
import { useParts } from '../../parts/context.ts';
import { LongList } from '../../parts/long-list.tsx';
import { OtherServerRow } from './other-server-row.tsx';
import { ServerItem } from './server-item.tsx';
import type { ServerList, UsedServer } from './server-list.ts';

// The used servers, or a text when there is no used server. An absent server list does not tell that there is no server. The
// other servers are in a closed list below them.
export function Body(props: {
  readonly list: ServerList;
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
  const names = (): ReadonlyArray<string> => props.list.used.map(({ name }) => name);
  const serverOf = (name: string): UsedServer | undefined =>
    props.list.used.find((server) => server.name === name);
  return (
    <>
      {props.list.used.length > 0 ? (
        <LongList each={names()}>
          {(name): JSX.Element => (
            <Show when={serverOf(name)}>
              {(server: () => UsedServer): JSX.Element => (
                <ServerItem
                  server={server()}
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
        onOpen={props.onOpenOthers}
      >
        {(server): JSX.Element => <OtherServerRow server={server} />}
      </ClosedList>
    </>
  );
}
