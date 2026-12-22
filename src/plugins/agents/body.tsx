import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { EndedList } from './ended-list.tsx';
import { Group } from './group.tsx';
import { createSecondsClock } from './seconds-clock.ts';
import { ShellRow } from './shell-row.tsx';
import { SubagentRow } from './subagent-row.tsx';
import type { WorkList } from './work-list.ts';
import { runningCount } from './work-list.ts';

// These icons need a Nerd Font.
const SUBAGENTS_ICON = '\u{F06A9}';
const SHELLS_ICON = '\u{F018D}';

// The running work in groups, or a text when nothing runs. The ended subagents are below it.
export function Body(props: {
  readonly list: WorkList;
  readonly onOpenSession: (sessionID: string) => void;
}): JSX.Element {
  const parts = useParts();
  const clock = createSecondsClock();
  return (
    <>
      <Show when={runningCount(props.list) === 0}>
        <text fg={parts.theme.text.muted}>nothing running</text>
      </Show>
      <Show when={props.list.subagents.length > 0}>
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
      </Show>
      <Show when={props.list.shells.length > 0}>
        <box width="100%" marginTop={props.list.subagents.length > 0 ? 1 : 0}>
          <Group
            icon={SHELLS_ICON}
            name="shells"
            each={props.list.shells}
            idOf={({ shellID }) => shellID}
          >
            {(shell): JSX.Element => <ShellRow shell={shell()} clock={clock} />}
          </Group>
        </box>
      </Show>
      <EndedList each={props.list.ended} onOpenSession={props.onOpenSession} />
    </>
  );
}
