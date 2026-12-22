import type { SessionData } from '../../session-data.ts';
import type { Subagent } from '../../subagents.ts';

// A running subagent and its level. A subagent on level 0 has no running parent above it.
export type RunningSubagent = Subagent & { readonly level: number };

// The work that `Agents & shells` shows.
export type WorkList = {
  // From the oldest to the newest, each with its nested subagents below it.
  readonly subagents: ReadonlyArray<RunningSubagent>;
};

// A subagent with no start time is after the others.
const startOf = ({ started }: Subagent): number => started ?? Number.POSITIVE_INFINITY;

const byStart = (a: Subagent, b: Subagent): number =>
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

export const readWorkList = (session: Pick<SessionData, 'subagents'>): WorkList => ({
  subagents: runningTree(session.subagents()),
});
