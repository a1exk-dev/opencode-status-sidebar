import type { JSX } from '@opentui/solid';
import { useParts } from './context.ts';

// The last row of a list that opens with a click. It tells what the next click does. The parent handles the click, because
// a Sidebar plugin can open its list with a click on more rows than this one.
export function MoreRow(props: { readonly open: boolean }): JSX.Element {
  const parts = useParts();
  return (
    <box flexDirection="row" width="100%" justifyContent="flex-end">
      {/* A click moves this row, so a selectable text shows a selection after the click. */}
      <text selectable={false} wrapMode="none" fg={parts.theme.text.muted}>
        {props.open ? '↑ less' : '↓ more'}
      </text>
    </box>
  );
}
