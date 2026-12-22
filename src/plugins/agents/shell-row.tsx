import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { durationText } from '../../duration.ts';
import { ClickItem } from '../../parts/click-item.tsx';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { BackgroundShell } from '../../shells.ts';
import { agentNameText } from './agent-name.ts';
import type { SecondsClock } from './seconds-clock.ts';

// A background shell: the moving mark, its command, `@` with the agent name when a subagent started it, and its elapsed time.
// A left click opens the output of the shell.
export function ShellRow(props: {
  readonly shell: BackgroundShell;
  readonly clock: SecondsClock;
  readonly onOpen: () => void;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  const owner = (): string => {
    const agent = agentNameText(props.shell.agent, renderer.widthMethod);
    return agent === '' ? '' : `@${agent}`;
  };
  props.clock.holdWhile(() => true);
  return (
    <ClickItem opensOn="release" onClick={props.onOpen}>
      {(nameColor): JSX.Element => (
        <ListRow
          mark="in-progress"
          name={{
            text: props.shell.command,
            color: nameColor(parts.theme.text.base),
          }}
          detail={[
            { text: owner(), color: parts.theme.text.muted },
            {
              text: durationText(props.clock.now() - props.shell.started),
              color: parts.theme.text.muted,
            },
          ]}
        />
      )}
    </ClickItem>
  );
}
