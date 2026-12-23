import type { JSX } from '@opentui/solid';
import { useTheme } from './context.ts';
import type { LabelText } from './label.ts';
import { labelsOf } from './label.ts';
import { Labels } from './labels.tsx';
import { useToggleClick } from './toggle-click.ts';

// The sign of a row that opens and closes. It tells what the next left click does.
export const toggleSign = (open: boolean): string => (open ? '−' : '+');

// The row that opens the list below it: a text, and `+` or `−` at the right edge. The parent keeps
// the state and draws the list.
export function SignRow(props: {
  // A string is in the muted color.
  readonly text: LabelText | ReadonlyArray<LabelText>;
  readonly open: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const theme = useTheme();
  const onToggle = useToggleClick(() => {
    props.onToggle();
  });
  return (
    <box flexDirection="row" width="100%" justifyContent="space-between" onMouseDown={onToggle}>
      <box flexDirection="row" flexShrink={1} overflow="hidden">
        <Labels labels={labelsOf(props.text, theme.text.muted)} gap="" />
      </box>
      <text flexShrink={0} wrapMode="none" fg={theme.text.muted}>
        {toggleSign(props.open)}
      </text>
    </box>
  );
}
