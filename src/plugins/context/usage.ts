import type { Model, SessionMessage } from '../../host.ts';
import type { ModelRef, SessionData } from '../../session-data.ts';

type Reply = Extract<SessionMessage, { type: 'assistant' }>;
type CompleteReply = Reply & { readonly tokens: NonNullable<Reply['tokens']> };

// The tokens of each part of the context window.
export type PartTokens = {
  readonly cache: number;
  readonly input: number;
  readonly reply: number;
};

// What fills the context window of the session.
export type Usage = {
  // It is undefined before the first reply.
  readonly parts: PartTokens | undefined;
  // The context limit of the model. It is undefined when there is no known limit.
  readonly limit: number | undefined;
};

const isComplete = (message: SessionMessage): message is CompleteReply =>
  message.type === 'assistant' && message.tokens !== undefined;

const partsOf = ({ input, output, reasoning, cache }: CompleteReply['tokens']): PartTokens => ({
  cache: cache.read,
  input: input + cache.write,
  reply: output + reasoning,
});

// The context limit of a model. A model that opencode does not offer and a limit of 0 give no known limit.
function limitOf(models: ReadonlyArray<Model>, ref: ModelRef | undefined): number | undefined {
  // 2 providers can offer a model with the same id.
  const model = models.find(
    ({ id, providerID }) => id === ref?.id && providerID === ref.providerID,
  );
  return model === undefined || model.limit.context === 0 ? undefined : model.limit.context;
}

// The values come from the last reply with tokens, so a reply that runs keeps the values of the reply before it.
export function contextUsage({ messages, models, selectedModel }: SessionData): Usage {
  const reply = messages().findLast(isComplete);
  return {
    parts: reply && partsOf(reply.tokens),
    limit: limitOf(models(), reply?.model ?? selectedModel()),
  };
}
