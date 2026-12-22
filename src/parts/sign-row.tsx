import type { JSX } from '@opentui/solid';
import { useParts } from './context.ts';
import { useToggleClick } from './toggle-click.ts';

// The sign of a row that opens and closes. It tells what the next left click does.
export const toggleSign = (open: boolean): string => (open ? '−' : '+');

// The row that opens the list below it: a text, and `+` or `−` at the right edge. The parent keeps
// the state and draws the list.
export function SignRow(props: {
  readonly text: string;
  readonly open: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const parts = useParts();
  const onToggle = useToggleClick(() => {
    props.onToggle();
  });
  return (
    <box flexDirection="row" width="100%" justifyContent="space-between" onMouseDown={onToggle}>
      <text wrapMode="none" fg={parts.theme.text.muted}>
        {props.text}
      </text>
      <text flexShrink={0} wrapMode="none" fg={parts.theme.text.muted}>
        {toggleSign(props.open)}
      </text>
    </box>
  );
}
