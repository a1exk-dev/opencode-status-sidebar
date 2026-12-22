import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import { LongList } from '../../parts/long-list.tsx';
import type { ServerList } from './server-list.ts';
import { ServerRow } from './server-row.tsx';

// The used servers, or a text when there is no used server. An absent server list does not tell that there is no server.
export function Body(props: { readonly list: ServerList }): JSX.Element {
  const parts = useParts();
  return (
    <>
      {props.list.used.length > 0 ? (
        <LongList each={props.list.used}>
          {(server): JSX.Element => <ServerRow server={server} />}
        </LongList>
      ) : (
        <text fg={parts.theme.text.muted}>
          {props.list.total === 0 ? 'no MCP servers' : 'no calls yet'}
        </text>
      )}
    </>
  );
}
