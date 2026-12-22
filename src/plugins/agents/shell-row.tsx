import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { durationText } from '../../duration.ts';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { BackgroundShell } from '../../shells.ts';
import { agentTypeText } from './agent-type.ts';
import type { SecondsClock } from './seconds-clock.ts';

// A background shell: the moving mark, its command, `@` with the agent type when a subagent started it, and its elapsed time.
export function ShellRow(props: {
  readonly shell: BackgroundShell;
  readonly clock: SecondsClock;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  const owner = (): string => {
    const agent = agentTypeText(props.shell.agent, renderer.widthMethod);
    return agent === '' ? '' : `@${agent}`;
  };
  props.clock.holdWhile(() => true);
  return (
    <ListRow
      mark="in-progress"
      name={{ text: props.shell.command, color: parts.theme.text.base }}
      detail={[
        { text: owner(), color: parts.theme.text.muted },
        {
          text: durationText(props.clock.now() - props.shell.started),
          color: parts.theme.text.muted,
        },
      ]}
    />
  );
}
