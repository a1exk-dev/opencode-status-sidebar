import type { SessionMessage } from './host.ts';
import { isText } from './is-text.ts';

export type IdleMessage = Extract<SessionMessage, { type: 'idle' }>;

// The start and the end of a run in milliseconds. A time is undefined when opencode does not give it.
export type Run = { readonly start: number | undefined; readonly end: number | undefined };

type Messages = ReadonlyArray<SessionMessage>;
type Reason = { readonly text: string | undefined; readonly created: number };

// The error texts of the failed runs. The Plugin does not load the messages of a subagent that a Code Mode script started.
// The last text of each session thus stays here after opencode drops the messages.
export type FailureReasons = {
  // Keeps the text of the newest run in `messages`. The messages go from old to new.
  readonly remember: (sessionID: string, messages: Messages) => void;
  // Gives the error text of a failed run from the known messages of its session, or else the text that `remember` kept. It is
  // undefined when neither of them has the text.
  readonly find: (sessionID: string, run: Run, messages: Messages) => string | undefined;
};

// Gives the newest `idle` message, which opencode adds at the end of a run.
export const newestIdle = (
  messages: Messages,
  counts: (created: number) => boolean = () => true,
): IdleMessage | undefined =>
  messages.findLast((one): one is IdleMessage => one.type === 'idle' && counts(one.time.created));

// The error text of the run that ended with the message.
export function reasonOf({ error }: IdleMessage): string | undefined {
  const text = error?.message.trim();
  return isText(text) ? text : undefined;
}

export function createFailureReasons(): FailureReasons {
  const kept = new Map<string, Reason>();
  return {
    remember: (sessionID, messages) => {
      const message = newestIdle(messages);
      if (message !== undefined) {
        kept.set(sessionID, { text: reasonOf(message), created: message.time.created });
      }
    },
    find: (sessionID, { start, end }, messages) => {
      // The newest `idle` message can be from a run before this one. It can also be from a run after it, because opencode gives
      // the times of a run later than its message.
      const isOfRun = (created: number): boolean =>
        (start === undefined || created >= start) && (end === undefined || created <= end);
      const message = newestIdle(messages, isOfRun);
      if (message !== undefined) {
        return reasonOf(message);
      }
      const reason = kept.get(sessionID);
      return reason !== undefined && isOfRun(reason.created) ? reason.text : undefined;
    },
  };
}
