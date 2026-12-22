import type { SessionMessage } from '../../host.ts';

type Reply = Extract<SessionMessage, { type: 'assistant' }>;

// One model step: one assistant message. `chars` is the length of the streamed text and reasoning.
export type Step = Pick<Reply['time'], 'created' | 'firstToken' | 'streamed' | 'completed'> &
  Pick<Reply, 'tokens'> & { readonly chars: number };

// The assistant messages after a user message, up to the next user message.
export type Turn = {
  readonly steps: ReadonlyArray<Step>;
  // False when the messages do not include the user message of the turn. The first step can then be missing.
  readonly hasStart: boolean;
  readonly running: boolean;
};

export type Turns = {
  // The turns before the last turn, from old to new. Each of them has its user message.
  readonly older: ReadonlyArray<Turn>;
  // It has no steps when the session has no reply after the last user message.
  readonly last: Turn;
};

// `streamedLength` gives the streamed text length of a message, because the messages do not hold it.
// `sessionRuns` tells if opencode works in the session.
export function turnsFromMessages(
  messages: ReadonlyArray<SessionMessage>,
  streamedLength: (messageID: string) => number,
  sessionRuns: boolean,
): Turns {
  const stepsOf = (part: ReadonlyArray<SessionMessage>): ReadonlyArray<Step> =>
    part.flatMap((message): Array<Step> =>
      message.type === 'assistant'
        ? [
            {
              created: message.time.created,
              firstToken: message.time.firstToken,
              streamed: message.time.streamed,
              completed: message.time.completed,
              tokens: message.tokens,
              chars: streamedLength(message.id),
            },
          ]
        : [],
    );
  const starts = messages.flatMap(({ type }, index) => (type === 'user' ? [index] : []));
  const lastStart = starts.at(-1);
  const newest = messages.slice(lastStart ?? 0);
  return {
    // Only the last turn can run. An older step with no completed time ended.
    older: starts.slice(0, -1).map((start, index) => ({
      steps: stepsOf(messages.slice(start, starts[index + 1])),
      hasStart: true,
      running: false,
    })),
    last: {
      steps: stepsOf(newest),
      hasStart: lastStart !== undefined,
      running: runs(newest, sessionRuns),
    },
  };
}

// opencode adds an idle message when a turn stops, also when the user interrupts a step that has no completed time. Between
// 2 steps, the last step has a completed time, and only the session status tells that the turn runs. A step with no
// completed time also runs while opencode does not know the status.
function runs(turn: ReadonlyArray<SessionMessage>, sessionRuns: boolean): boolean {
  const last = turn.findLast(({ type }) => type === 'assistant' || type === 'idle');
  return last?.type === 'assistant' && (sessionRuns || last.time.completed === undefined);
}
