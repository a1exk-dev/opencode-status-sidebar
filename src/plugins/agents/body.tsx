import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useTheme } from '../../parts/context.ts';
import type { RowLimit } from '../../settings/row-limit.ts';
import type { BackgroundShell } from '../../shells.ts';
import { EndedList } from './ended-list.tsx';
import { Group } from './group.tsx';
import { SHELLS_ICON, SUBAGENTS_ICON } from './icons.ts';
import { createSecondsClock } from './seconds-clock.ts';
import { ShellRow } from './shell-row.tsx';
import { SubagentRow } from './subagent-row.tsx';
import type { WorkList } from './work-list.ts';
import { runningCount } from './work-list.ts';

// The running work in groups, or a text when nothing runs. The ended subagents are below it.
export function Body(props: {
  readonly list: WorkList;
  // The number of items that each long list shows before `↓ more`.
  readonly rowLimit: RowLimit;
  readonly onOpenSession: (sessionID: string) => void;
  readonly onOpenOutput: (shell: BackgroundShell) => void;
}): JSX.Element {
  const theme = useTheme();
  const clock = createSecondsClock();
  return (
    <>
      <Show when={runningCount(props.list) === 0}>
        <text fg={theme.text.muted}>nothing running</text>
      </Show>
      <Show when={props.list.subagents.length > 0}>
        <Group
          icon={SUBAGENTS_ICON}
          name="subagents"
          each={props.list.subagents}
          limit={props.rowLimit}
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
            limit={props.rowLimit}
            idOf={({ shellID }) => shellID}
          >
            {(shell): JSX.Element => (
              <ShellRow
                shell={shell()}
                clock={clock}
                onOpen={() => {
                  props.onOpenOutput(shell());
                }}
              />
            )}
          </Group>
        </box>
      </Show>
      <EndedList
        each={props.list.ended}
        limit={props.rowLimit}
        onOpenSession={props.onOpenSession}
      />
    </>
  );
}
