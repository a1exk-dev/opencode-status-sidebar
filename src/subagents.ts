import type { Host } from './host.ts';

// A session that a different session of the tree started.
export type Subagent = {
  readonly sessionID: string;
  // The session that started the subagent.
  readonly parentID: string | undefined;
  readonly name: string | undefined;
  // The agent type, for example `explore`.
  readonly agent: string | undefined;
  readonly running: boolean;
  // The start of the last run in milliseconds. It is undefined when opencode does not give it.
  readonly started: number | undefined;
};

type Sessions = Pick<Host['data']['session'], 'family' | 'get' | 'status'>;
type Session = NonNullable<ReturnType<Sessions['get']>>;

// After the end of a run, opencode can still have the outcome and the times of an older run. The new times arrive a short
// time later.
const waitsForEnd = ({ outcome, time: { busy, idle } }: Session): boolean =>
  outcome !== undefined && busy !== undefined && idle !== undefined && idle < busy;

// All other sessions in the tree of the session on the screen.
export const readSubagents = (sessions: Sessions, currentID: string): ReadonlyArray<Subagent> =>
  sessions.family(currentID).flatMap((sessionID) => {
    const session = sessions.get(sessionID);
    if (sessionID === currentID || session === undefined) {
      return [];
    }
    return [
      {
        sessionID,
        parentID: session.parentID,
        name: session.title,
        agent: session.agent,
        // The status is first, because `outcome` keeps the value of the run before.
        running: sessions.status(sessionID) === 'running' || waitsForEnd(session),
        started: session.time.busy ?? session.time.created,
      },
    ];
  });
