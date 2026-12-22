import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { Show } from 'solid-js';
import { durationText } from '../../duration.ts';
import { ClickItem } from '../../parts/click-item.tsx';
import { ClosedList } from '../../parts/closed-list.tsx';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import { DEFAULT_LIMIT } from '../../parts/long-list.tsx';
import type { State } from '../../parts/mark.tsx';
import { MARK_COLUMNS } from '../../parts/mark.tsx';
import type { SubagentEnd } from '../../subagents.ts';
import { agentTypeText } from './agent-type.ts';
import { keyedRows } from './keyed-rows.tsx';
import { nameOf } from './subagent-text.ts';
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
  readonly onOpenSession: (sessionID: string) => void;
}): JSX.Element {
  const parts = useParts();
  const text = (): ReadonlyArray<Label> => {
    const { muted, feedback } = parts.theme.text;
    const failed = failedCount(props.each);
    return [
      { text: `${props.each.length} ended`, color: muted },
      ...(failed === 0 ? [] : [{ text: ` · ${failed} failed`, color: feedback.error.base }]),
    ];
  };
  const rows = keyedRows(
    () => props.each,
    ({ sessionID }) => sessionID,
    (subagent): JSX.Element => (
      <EndedRow
        subagent={subagent()}
        onOpen={() => {
          props.onOpenSession(subagent().sessionID);
        }}
      />
    ),
  );
  return (
    <ClosedList text={text()} each={rows.ids()} limit={DEFAULT_LIMIT}>
      {rows.row}
    </ClosedList>
  );
}

// An ended subagent: the mark of its outcome, its name, its agent type, and the time of its last run. The reason of a failure is
// below the name. A left click on each of the 2 rows opens the session of the subagent.
function EndedRow(props: {
  readonly subagent: EndedSubagent;
  readonly onOpen: () => void;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  const detail = (): string => {
    const { duration } = props.subagent.end;
    return [
      agentTypeText(props.subagent.agent, renderer.widthMethod),
      duration === undefined ? '' : durationText(duration),
    ]
      .filter((text) => text !== '')
      .join(' · ');
  };
  return (
    <ClickItem onClick={props.onOpen}>
      {(hover): JSX.Element => (
        <>
          <ListRow
            mark={MARKS[props.subagent.end.outcome]}
            name={{
              text: nameOf(props.subagent),
              color: hover() ? parts.theme.hue.accent[500] : parts.theme.text.muted,
            }}
            detail={{ text: detail(), color: parts.theme.text.muted }}
          />
          <Show when={props.subagent.end.reason}>
            {(reason: () => string): JSX.Element => (
              <ListRow
                lead={{ text: ' '.repeat(MARK_COLUMNS), color: parts.theme.text.muted }}
                name={{ text: reason(), color: parts.theme.text.feedback.error.base }}
              />
            )}
          </Show>
        </>
      )}
    </ClickItem>
  );
}
