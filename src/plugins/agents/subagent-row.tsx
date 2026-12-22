import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { durationText } from '../../duration.ts';
import { ClickItem } from '../../parts/click-item.tsx';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import { agentTypeText } from './agent-type.ts';
import type { SecondsClock } from './seconds-clock.ts';
import type { RunningSubagent } from './work-list.ts';

// The name of a subagent when opencode gives none.
const NO_NAME = 'untitled';

// A running subagent: the moving mark, its name, its agent type, and its elapsed time. `└` shows that it belongs to the
// subagent above it. A left click opens the session of the subagent.
export function SubagentRow(props: {
  readonly subagent: RunningSubagent;
  readonly clock: SecondsClock;
  readonly onOpen: () => void;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  const lead = (): Label | undefined => {
    const { level } = props.subagent;
    return level === 0
      ? undefined
      : { text: `${'  '.repeat(level - 1)}└ `, color: parts.theme.text.faint };
  };
  const elapsed = (): string => {
    const { started } = props.subagent;
    return started === undefined ? '' : durationText(props.clock.now() - started);
  };
  props.clock.holdWhile(() => props.subagent.started !== undefined);
  return (
    <ClickItem onClick={props.onOpen}>
      {(hover): JSX.Element => (
        <ListRow
          lead={lead()}
          mark="in-progress"
          name={{
            text: props.subagent.name || NO_NAME,
            color: hover() ? parts.theme.hue.accent[500] : parts.theme.text.base,
          }}
          detail={[
            {
              text: agentTypeText(props.subagent.agent, renderer.widthMethod),
              color: parts.theme.text.muted,
            },
            { text: elapsed(), color: parts.theme.text.muted },
          ]}
        />
      )}
    </ClickItem>
  );
}
