import { createEffect, createMemo, mapArray } from 'solid-js';
import type { SessionData, SessionWork } from '../session-data.ts';

// Loads the older messages of a session page after page, up to the start of the session or up to a failed request. It stops
// when the Solid owner ends. More than one caller sends no more requests.
export function loadFullHistory({
  historyState,
  loadOlderMessages,
}: Pick<SessionWork, 'historyState' | 'loadOlderMessages'>): void {
  createEffect(() => {
    if (historyState() === 'partial') {
      loadOlderMessages();
    }
  });
}

// A subagent, with the time of the newest call that started or continued it.
export type CalledSubagent = { readonly sessionID: string; readonly newestCall: number };

// Does the same for each of the subagents `called`, one subagent after the other. Many subagents thus send no burst
// of requests. A failed request for one subagent does not stop the others.
export function loadSubagentHistories(
  { subagent }: Pick<SessionData, 'subagent'>,
  called: () => ReadonlyArray<CalledSubagent>,
): void {
  const sessionIDs = createMemo(() => called().map(({ sessionID }) => sessionID));
  const newestCall = (id: string): number =>
    called().find(({ sessionID }) => sessionID === id)?.newestCall ?? 0;
  const stateOf = (sessionID: string): ReturnType<SessionWork['historyState']> =>
    subagent(sessionID).historyState();
  // The subagent that sends the next request. It is undefined while a request runs. A started subagent is first, because the
  // list can get a new subagent before it.
  const next = createMemo(() => {
    const ids = sessionIDs();
    return ids.some((id) => stateOf(id) === 'loading')
      ? undefined
      : (ids.find((id) => stateOf(id) === 'partial') ??
          ids.find((id) => stateOf(id) === 'not-started'));
  });
  // `follow` sends the first request of a subagent, so a subagent that did not start waits for its turn.
  const followed = createMemo(() =>
    sessionIDs().filter((id) => id === next() || stateOf(id) !== 'not-started'),
  );
  createEffect(
    mapArray(followed, (id) => {
      subagent(id).follow(() => newestCall(id));
    }),
  );
  createEffect(() => {
    const id = next();
    if (id !== undefined) {
      subagent(id).loadOlderMessages();
    }
  });
}
