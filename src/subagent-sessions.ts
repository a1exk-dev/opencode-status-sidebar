import { onCleanup } from 'solid-js';
import type { Host } from './host.ts';

// The sessions of the subagents that opencode does not have, for example a nested subagent after a resume.
export type SubagentSessions = {
  // Asks opencode for the session one time. It does nothing while opencode has the session. A Solid effect that calls it runs
  // again when opencode has the session or drops it. A request that waits goes away when each effect that asked for it ended. The
  // next call then asks again.
  readonly load: (sessionID: string) => void;
  readonly stop: () => void;
};

export function createSubagentSessions(
  session: Pick<Host['data']['session'], 'get' | 'sync'>,
): SubagentSessions {
  const asked = new Set<string>();
  // The number of effects that need each session.
  const users = new Map<string, number>();
  const addUsers = (sessionID: string, count: number): void => {
    users.set(sessionID, (users.get(sessionID) ?? 0) + count);
  };
  let stopped = false;
  // The requests go one after the other, so that many subagents send no burst of requests. They do not wait for the requests of
  // `createSubagentTurn`: a session is small, and a long history must not delay the rows.
  let last = Promise.resolve();
  const ask = async (sessionID: string): Promise<void> => {
    if (users.get(sessionID) === 0) {
      asked.delete(sessionID);
      return;
    }
    // opencode can load the session itself while a different request runs.
    if (!stopped && session.get(sessionID) === undefined) {
      // After a failed request, the subagent has no row.
      await session.sync(sessionID).catch(() => undefined);
    }
  };
  return {
    load: (sessionID) => {
      if (session.get(sessionID) !== undefined) {
        return;
      }
      addUsers(sessionID, 1);
      onCleanup(() => {
        addUsers(sessionID, -1);
      });
      if (!asked.has(sessionID)) {
        asked.add(sessionID);
        last = last.then(() => ask(sessionID));
      }
    },
    stop: () => {
      stopped = true;
    },
  };
}
