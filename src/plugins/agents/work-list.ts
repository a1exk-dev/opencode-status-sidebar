import type { SessionData } from '../../session-data.ts';
import type { BackgroundShell } from '../../shells.ts';
import type { Subagent, SubagentEnd } from '../../subagents.ts';

// A running subagent and its level. A subagent on level 0 has no running parent above it.
export type RunningSubagent = Subagent & { readonly level: number };

// A subagent that does not run and has a result.
export type EndedSubagent = Subagent & { readonly end: SubagentEnd };

// The work that `Agents & shells` shows.
export type WorkList = {
  // From the oldest to the newest, each with its nested subagents below it.
  readonly subagents: ReadonlyArray<RunningSubagent>;
  // From the oldest to the newest.
  readonly shells: ReadonlyArray<BackgroundShell>;
  // The newest end is first.
  readonly ended: ReadonlyArray<EndedSubagent>;
};

type Started = Pick<Subagent, 'started'>;

// An item with no start time is after the others.
const startOf = ({ started }: Started): number => started ?? Number.POSITIVE_INFINITY;

const byStart = (a: Started, b: Started): number =>
  startOf(a) === startOf(b) ? 0 : startOf(a) - startOf(b);

function runningTree(subagents: ReadonlyArray<Subagent>): ReadonlyArray<RunningSubagent> {
  const running = subagents.filter((subagent) => subagent.running).toSorted(byStart);
  const ids = new Set(running.map(({ sessionID }) => sessionID));
  // The key is undefined for a subagent whose parent does not run, and for a subagent of the session on the screen.
  const byParent = Map.groupBy(running, ({ parentID }) =>
    parentID !== undefined && ids.has(parentID) ? parentID : undefined,
  );
  const below = (parentID: string | undefined, level: number): ReadonlyArray<RunningSubagent> =>
    (byParent.get(parentID) ?? []).flatMap((subagent) => [
      { ...subagent, level },
      ...below(subagent.sessionID, level + 1),
    ]);
  return below(undefined, 0);
}

// The number of all running rows, also of the hidden rows.
export const runningCount = ({ subagents, shells }: WorkList): number =>
  subagents.length + shells.length;

// The number of the ended subagents that failed.
export const failedCount = (ended: ReadonlyArray<EndedSubagent>): number =>
  ended.filter(({ end }) => end.outcome === 'failed').length;

// A subagent with no end time is after the others.
const endOf = ({ end }: EndedSubagent): number => end.at ?? 0;

const endedSubagents = (
  subagents: ReadonlyArray<Subagent>,
  counted: ReadonlySet<string>,
): ReadonlyArray<EndedSubagent> =>
  subagents
    .filter(
      (subagent): subagent is EndedSubagent =>
        subagent.end !== undefined && counted.has(subagent.sessionID),
    )
    .toSorted((a, b) => endOf(b) - endOf(a));

// `counted` has the IDs of the subagents that no revert hides. A revert hides no running work.
export const readWorkList = (
  session: Pick<SessionData, 'subagents' | 'shells'>,
  counted: ReadonlySet<string>,
): WorkList => ({
  subagents: runningTree(session.subagents()),
  shells: session.shells().toSorted(byStart),
  ended: endedSubagents(session.subagents(), counted),
});
