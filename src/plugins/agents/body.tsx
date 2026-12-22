import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import { EndedList } from './ended-list.tsx';
import { Group } from './group.tsx';
import { createSecondsClock } from './seconds-clock.ts';
import { SubagentRow } from './subagent-row.tsx';
import type { WorkList } from './work-list.ts';

// U+F06A9 needs a Nerd Font.
const SUBAGENTS_ICON = '\u{F06A9}';

// The running work in groups, or a text when nothing runs. The ended subagents are below it.
export function Body(props: {
  readonly list: WorkList;
  readonly onOpenSession: (sessionID: string) => void;
}): JSX.Element {
  const parts = useParts();
  const clock = createSecondsClock();
  return (
    <>
      {props.list.subagents.length > 0 ? (
        <Group
          icon={SUBAGENTS_ICON}
          name="subagents"
          each={props.list.subagents}
          idOf={({ sessionID }) => sessionID}
        >
          {(subagent): JSX.Element => (
            <SubagentRow
              subagent={subagent()}
              clock={clock}
              onOpen={() => {
                props.onOpenSession(subagent().sessionID);
              }}
            />
          )}
        </Group>
      ) : (
        <text fg={parts.theme.text.muted}>nothing running</text>
      )}
      <EndedList each={props.list.ended} onOpenSession={props.onOpenSession} />
    </>
  );
}
