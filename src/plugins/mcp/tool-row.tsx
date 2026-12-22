import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ToolCalls } from './server-calls.ts';

// A tool of an open server: its name, the agent name when only subagents called the tool, the count of its failed calls,
// and the count of all its calls.
export function ToolRow(props: { readonly tool: ToolCalls }): JSX.Element {
  const parts = useParts();
  const text = (): SidebarTheme['text'] => parts.theme.text;
  const agent = (): string =>
    props.tool.agent === undefined || props.tool.running ? '' : `@${props.tool.agent}`;
  return (
    <ListRow
      name={{
        text: props.tool.name,
        color: props.tool.running ? text().feedback.warning.base : text().muted,
      }}
      detail={[
        // The row does not draw an empty text.
        { text: agent(), color: text().muted },
        {
          text: props.tool.failed > 0 ? `${props.tool.failed} failed` : '',
          color: text().feedback.error.base,
        },
        { text: `×${props.tool.count}`, color: text().muted },
      ]}
    />
  );
}
