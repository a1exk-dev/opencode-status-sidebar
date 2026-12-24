import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { Show } from 'solid-js';
import { durationText } from '../../duration.ts';
import { ClickItem } from '../../parts/click-item.tsx';
import { ClosedList } from '../../parts/closed-list.tsx';
import { useTheme } from '../../parts/context.ts';
import type { LabelText } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { State } from '../../parts/mark.tsx';
import { MARK_COLUMNS } from '../../parts/mark.tsx';
import type { RowLimit } from '../../settings/row-limit.ts';
import type { SubagentEnd } from '../../subagents.ts';
import { agentNameText } from './agent-name.ts';
import type { EndedSubagent } from './work-list.ts';
import { failedCount } from './work-list.ts';

const MARKS: Readonly<Record<SubagentEnd['outcome'], State>> = {
  succeeded: 'done',
  failed: 'failed',
  interrupted: 'off',
};

// The ended subagents: 1 row with their number, which opens the list with a left click.
export function EndedList(props: {
  readonly each: ReadonlyArray<EndedSubagent>;
  // The number of subagents that the open list shows before `↓ more`.
  readonly limit: RowLimit;
  readonly onOpenSession: (sessionID: string) => void;
}): JSX.Element {
  const theme = useTheme();
  const text = (): ReadonlyArray<LabelText> => {
    const failed = failedCount(props.each);
    return [
      `${props.each.length} ended`,
      ...(failed === 0
        ? []
        : [{ text: ` · ${failed} failed`, color: theme.text.feedback.error.base }]),
    ];
  };
  return (
    <ClosedList
      text={text()}
      each={props.each}
      idOf={({ sessionID }) => sessionID}
      limit={props.limit}
    >
      {(subagent): JSX.Element => (
        <EndedRow
          subagent={subagent()}
          onOpen={() => {
            props.onOpenSession(subagent().sessionID);
          }}
        />
      )}
    </ClosedList>
  );
}

// An ended subagent: the mark of its outcome, its name, its agent name, and the time of its last run. The reason of a failure is
// below the name. A left click on each of the 2 rows opens the session of the subagent.
function EndedRow(props: {
  readonly subagent: EndedSubagent;
  readonly onOpen: () => void;
}): JSX.Element {
  const theme = useTheme();
  const renderer = useRenderer();
  const detail = (): string => {
    const { duration } = props.subagent.end;
    return [
      agentNameText(props.subagent.agent, renderer.widthMethod),
      duration === undefined ? '' : durationText(duration),
    ]
      .filter((text) => text !== '')
      .join(' · ');
  };
  return (
    <ClickItem onClick={props.onOpen}>
      {(nameColor): JSX.Element => (
        <>
          <ListRow
            mark={MARKS[props.subagent.end.outcome]}
            name={{
              text: props.subagent.name,
              color: nameColor(theme.text.muted),
            }}
            detail={detail()}
          />
          <Show when={props.subagent.end.reason}>
            {(reason: () => string): JSX.Element => (
              <ListRow
                lead={' '.repeat(MARK_COLUMNS)}
                name={{ text: reason(), color: theme.text.feedback.error.base }}
              />
            )}
          </Show>
        </>
      )}
    </ClickItem>
  );
}
