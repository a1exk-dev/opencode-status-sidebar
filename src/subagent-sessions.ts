import type { Host } from './host.ts';

// The sessions of the subagents that opencode does not have, for example a nested subagent after a resume.
export type SubagentSessions = {
  // Asks opencode for the session one time. It does nothing while opencode has the session. A Solid effect that calls it runs
  // again when opencode has the session or drops it.
  readonly load: (sessionID: string) => void;
  readonly stop: () => void;
};

export function createSubagentSessions(
  session: Pick<Host['data']['session'], 'get' | 'sync'>,
): SubagentSessions {
  const asked = new Set<string>();
  let stopped = false;
  // The requests go one after the other, so that many subagents send no burst of requests. They do not wait for the requests of
  // `createSubagentTurn`: a session is small, and a long history must not delay the rows.
  let last = Promise.resolve();
  const ask = async (sessionID: string): Promise<void> => {
    // opencode can load the session itself while a different request runs.
    if (!stopped && session.get(sessionID) === undefined) {
      // After a failed request, the subagent has no row.
      await session.sync(sessionID).catch(() => undefined);
    }
  };
  return {
    load: (sessionID) => {
      if (session.get(sessionID) === undefined && !asked.has(sessionID)) {
        asked.add(sessionID);
        last = last.then(() => ask(sessionID));
      }
    },
    stop: () => {
      stopped = true;
    },
  };
}
