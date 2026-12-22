import type { SessionMessage } from './host.ts';
import { isText } from './is-text.ts';

export type IdleMessage = Extract<SessionMessage, { type: 'idle' }>;

// The start and the end of a run in milliseconds. A time is undefined when opencode does not give it.
export type Run = { readonly start: number | undefined; readonly end: number | undefined };

type Reason = { readonly text: string | undefined; readonly created: number };

// The error texts of the failed runs. The Plugin follows no messages of a subagent that a Code Mode script started, so the last
// found text of each session stays here after opencode drops the messages.
export type FailureReasons = {
  // Gives the error text of a failed run. `messages` are the known messages of its session, from old to new. It is undefined
  // when no known message has the text.
  readonly find: (
    sessionID: string,
    run: Run,
    messages: ReadonlyArray<SessionMessage>,
  ) => string | undefined;
};

export function createFailureReasons(): FailureReasons {
  const found = new Map<string, Reason>();
  return {
    find: (sessionID, { start, end }, messages) => {
      // The newest `idle` message can be from a run before this one. It can also be from a run after it, because opencode gives
      // the times of a run later than its message.
      const isOfRun = (created: number): boolean =>
        (start === undefined || created >= start) && (end === undefined || created <= end);
      const message = messages.findLast(
        (one): one is IdleMessage => one.type === 'idle' && isOfRun(one.time.created),
      );
      if (message !== undefined) {
        const text = message.error?.message.trim();
        found.set(sessionID, {
          text: isText(text) ? text : undefined,
          created: message.time.created,
        });
      }
      const reason = found.get(sessionID);
      return reason !== undefined && isOfRun(reason.created) ? reason.text : undefined;
    },
  };
}
