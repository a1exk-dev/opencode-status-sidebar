import type { JSX } from '@opentui/solid';
import { useTheme } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { ToolCalls } from './server-calls.ts';

// A tool of an open server: its name, the agent name when only subagents called the tool, the count of its failed calls,
// and the count of all its calls.
export function ToolRow(props: { readonly tool: ToolCalls }): JSX.Element {
  const theme = useTheme();
  const agent = (): string =>
    props.tool.agent === undefined || props.tool.running ? '' : `@${props.tool.agent}`;
  return (
    <ListRow
      name={{
        text: props.tool.name,
        color: props.tool.running ? theme.text.feedback.warning.base : theme.text.muted,
      }}
      detail={[
        // The row does not draw an empty text.
        agent(),
        {
          text: props.tool.failed > 0 ? `${props.tool.failed} failed` : '',
          color: theme.text.feedback.error.base,
        },
        `×${props.tool.count}`,
      ]}
    />
  );
}
