import type { Plugin } from '@opencode/plugin/tui';

export type Tokens = {
  readonly input: number;
  readonly output: number;
  readonly reasoning: number;
  readonly cache: { readonly read: number; readonly write: number };
};

type HostMessage = ReturnType<Plugin.Context['data']['session']['message']['list']>[number];

// The members of a session message that the speed stats read.
// Each message type of the host has these members, so the host message list is assignable to Message[].
export type Message = {
  readonly id: string;
  readonly type: HostMessage['type'];
  readonly time: {
    readonly created: number;
    readonly firstToken?: number;
    readonly streamed?: number;
    readonly completed?: number;
  };
  readonly tokens?: Tokens;
};

// One model step: one assistant message. `chars` is the length of the streamed text and reasoning.
export type Step = {
  readonly id: string;
  readonly created: number;
  readonly firstToken?: number;
  readonly streamed?: number;
  readonly tokens?: Tokens;
  readonly chars: number;
};

// The steps of the last turn: the assistant messages after the last user message.
export type Turn = {
  readonly steps: ReadonlyArray<Step>;
  readonly running: boolean;
};

export type StreamedText = {
  readonly assistantMessageID: string;
  readonly delta: string;
};

export const EMPTY_TURN: Turn = { steps: [], running: false };

// `previous` gives the streamed text length of each step, because the messages do not hold it.
export function turnFromMessages(
  messages: ReadonlyArray<Message>,
  previous: Turn = EMPTY_TURN,
): Turn {
  const start = messages.findLastIndex((message) => message.type === 'user') + 1;
  const rest = messages.slice(start);
  const chars = new Map(previous.steps.map((step) => [step.id, step.chars]));
  const steps = rest.flatMap((message): Array<Step> =>
    message.type === 'assistant'
      ? [
          {
            id: message.id,
            created: message.time.created,
            firstToken: message.time.firstToken,
            streamed: message.time.streamed,
            tokens: message.tokens,
            chars: chars.get(message.id) ?? 0,
          },
        ]
      : [],
  );
  // The host adds an idle message when a turn stops, also when the user interrupts a step that has no completed time.
  const last = rest.findLast((message) => message.type === 'assistant' || message.type === 'idle');
  const running = last?.type === 'assistant' && last.time.completed === undefined;
  return { steps, running };
}

export function addStreamedText(turn: Turn, event: StreamedText): Turn {
  if (!turn.steps.some((step) => step.id === event.assistantMessageID)) {
    return turn;
  }
  const steps = turn.steps.map((step) =>
    step.id === event.assistantMessageID
      ? { ...step, chars: step.chars + event.delta.length }
      : step,
  );
  return { ...turn, steps };
}
