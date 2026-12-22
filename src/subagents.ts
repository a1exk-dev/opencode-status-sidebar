import type { Run } from './failure-reasons.ts';
import { newestIdle, reasonOf } from './failure-reasons.ts';
import type { Host, SessionMessage } from './host.ts';
import { runDuration, runStart, subagentName } from './subagent-facts.ts';

type Sessions = Pick<Host['data']['session'], 'family' | 'get' | 'status'>;
type Session = NonNullable<ReturnType<Sessions['get']>>;

type KnownRuns = {
  // The known messages of a session, from old to new.
  readonly messages: (sessionID: string) => ReadonlyArray<SessionMessage>;
  // The error text of a failed run of a session. It is undefined when no known message has it.
  readonly failureReason: (sessionID: string, run: Run) => string | undefined;
};

// The end of the last run of a subagent.
export type SubagentEnd = {
  readonly outcome: NonNullable<Session['outcome']>;
  // The time of the end in milliseconds. It is undefined when opencode does not give it.
  readonly at: number | undefined;
  // The length of the run in milliseconds. It is undefined when opencode does not give the start or the end of the run.
  readonly duration: number | undefined;
  // The error text of a failed run. It is undefined for a different outcome, and when no known message has it.
  readonly reason: string | undefined;
};

// A session that a different session of the family started.
export type Subagent = {
  readonly sessionID: string;
  // The session that started the subagent.
  readonly parentID: string | undefined;
  // `untitled` when opencode gives no name.
  readonly name: string;
  // The agent name, for example `explore`.
  readonly agent: string | undefined;
  // True for a subagent that a Code Mode script started, with no `subagent` call.
  readonly fromScript: boolean;
  readonly running: boolean;
  // The start of the last run in milliseconds. It is undefined when opencode does not give it.
  readonly started: number | undefined;
  // It is undefined while the subagent runs, and when no run of the subagent has a result.
  readonly end: SubagentEnd | undefined;
};

// opencode gives the outcome and the times of a run a short time after its end. The `idle` message of the run has them
// immediately. A run that stopped with the opencode server never gets an outcome, a time, or an `idle` message. The times alone
// thus do not tell that a run ended a moment ago.
function readEnd(
  { outcome, time: { busy, idle } }: Session,
  messages: () => ReadonlyArray<SessionMessage>,
  failureReason: (run: Run) => string | undefined,
): SubagentEnd | undefined {
  const endOf = (
    result: SubagentEnd['outcome'],
    start: number | undefined,
    at: number | undefined,
    reason: () => string | undefined = () => failureReason({ start, end: at }),
  ): SubagentEnd => ({
    outcome: result,
    at,
    duration: runDuration(start, at),
    reason: result === 'failed' ? reason() : undefined,
  });
  if (idle !== undefined && (busy === undefined || idle >= busy)) {
    return outcome && endOf(outcome, busy, idle);
  }
  const message = newestIdle(messages());
  if (message !== undefined && (busy === undefined || message.time.created >= busy)) {
    return endOf(message.outcome, busy, message.time.created, () => reasonOf(message));
  }
  // The last run has no result, so the outcome is that of the run before it.
  return outcome && endOf(outcome, undefined, idle);
}

// A session can inherit the metadata of its parent, so only its own ID tells that a script started it.
function isFromScript({ metadata }: Session, sessionID: string): boolean {
  const marker = metadata?.['codemodeAgent'];
  return (
    typeof marker === 'object' &&
    marker !== null &&
    'childID' in marker &&
    marker['childID'] === sessionID
  );
}

// All other sessions in the family of the current session.
export const readSubagents = (
  sessions: Sessions,
  runs: KnownRuns,
  currentID: string,
): ReadonlyArray<Subagent> =>
  sessions.family(currentID).flatMap((sessionID) => {
    const session = sessions.get(sessionID);
    if (sessionID === currentID || session === undefined) {
      return [];
    }
    // The status is first, because `outcome` keeps the value of the run before.
    const running = sessions.status(sessionID) === 'running';
    return [
      {
        sessionID,
        parentID: session.parentID,
        name: subagentName(session.title),
        agent: session.agent,
        fromScript: isFromScript(session, sessionID),
        running,
        started: runStart(session.time),
        end: running
          ? undefined
          : readEnd(
              session,
              () => runs.messages(sessionID),
              (run) => runs.failureReason(sessionID, run),
            ),
      },
    ];
  });
