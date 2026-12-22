import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { Tally } from '../../parts/tally.tsx';
import type { ServerList } from './server-list.ts';
import { tallyItems } from './tally-items.ts';

// The right side of the expanded title row: the connected servers and all servers, for example `3/8`. With no server, it is
// empty.
export function ServerNumbers(props: { readonly list: ServerList }): JSX.Element {
  return (
    <Show when={props.list.total}>
      {(total: () => number): JSX.Element => <>{`${props.list.connected}/${total()}`}</>}
    </Show>
  );
}

// The right side of the folded title row.
export function ServerTally(props: { readonly list: ServerList }): JSX.Element {
  const parts = useParts();
  return <Tally items={tallyItems(props.list.shown, parts.theme)} />;
}
