import type { JSX } from '@opentui/solid';
import { ClosedList } from '../../parts/closed-list.tsx';
import { useParts } from '../../parts/context.ts';
import { LongList } from '../../parts/long-list.tsx';
import { OtherServerRow } from './other-server-row.tsx';
import type { ServerList } from './server-list.ts';
import { ServerRow } from './server-row.tsx';

// The used servers, or a text when there is no used server. An absent server list does not tell that there is no server. The
// other servers are in a closed list below them.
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
      <ClosedList text={`${props.list.others.length} not used`} each={props.list.others}>
        {(server): JSX.Element => <OtherServerRow server={server} />}
      </ClosedList>
    </>
  );
}
