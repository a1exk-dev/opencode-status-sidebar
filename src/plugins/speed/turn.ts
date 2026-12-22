import type { SessionMessage } from '../../host.ts';

type Reply = Extract<SessionMessage, { type: 'assistant' }>;

// One model step: one assistant message. `chars` is the length of the streamed text and reasoning.
export type Step = Pick<Reply['time'], 'created' | 'firstToken' | 'streamed'> &
  Pick<Reply, 'tokens'> & { readonly chars: number };

// The steps of the last turn: the assistant messages after the last user message.
export type Turn = {
  readonly steps: ReadonlyArray<Step>;
  // False when the messages do not include the user message of the turn. The first step can then be missing.
  readonly hasStart: boolean;
  readonly running: boolean;
};

// `streamedLength` gives the streamed text length of a message, because the messages do not hold it.
export function turnFromMessages(
  messages: ReadonlyArray<SessionMessage>,
  streamedLength: (messageID: string) => number,
): Turn {
  const start = messages.findLastIndex((message) => message.type === 'user') + 1;
  const rest = messages.slice(start);
  const steps = rest.flatMap((message): Array<Step> =>
    message.type === 'assistant'
      ? [
          {
            created: message.time.created,
            firstToken: message.time.firstToken,
            streamed: message.time.streamed,
            tokens: message.tokens,
            chars: streamedLength(message.id),
          },
        ]
      : [],
  );
  // The host adds an idle message when a turn stops, also when the user interrupts a step that has no completed time.
  const last = rest.findLast((message) => message.type === 'assistant' || message.type === 'idle');
  const running = last?.type === 'assistant' && last.time.completed === undefined;
  return { steps, hasStart: start > 0, running };
}
