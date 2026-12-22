import type { Model, SessionMessage } from '../../host.ts';
import type { ModelRef, SessionData } from '../../session-data.ts';

type Reply = Extract<SessionMessage, { type: 'assistant' }>;
type ReplyWithTokens = Reply & { readonly tokens: NonNullable<Reply['tokens']> };

// The tokens of each part of the context window.
export type PartTokens = {
  readonly cache: number;
  readonly input: number;
  readonly reply: number;
};

const NO_TOKENS: PartTokens = { cache: 0, input: 0, reply: 0 };

// What fills the context window of the session.
export type Usage = {
  // - `empty`: no reply has tokens yet.
  // - `compacted`: a compaction changed the context, and no reply gives its new size yet.
  // - `current`: the parts are the tokens of the last reply.
  // - `old`: a later reply ended with no tokens, so the parts are not the current values.
  readonly state: 'empty' | 'compacted' | 'current' | 'old';
  // Each part has 0 tokens in the states `empty` and `compacted`.
  readonly parts: PartTokens;
  // The context limit of the model. It is undefined when there is no known limit.
  readonly limit: number | undefined;
};

const hasTokens = (message: SessionMessage): message is ReplyWithTokens =>
  message.type === 'assistant' && message.tokens !== undefined;

const partsOf = ({ input, output, reasoning, cache }: ReplyWithTokens['tokens']): PartTokens => ({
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

const isCompletedCompaction = (message: SessionMessage): boolean =>
  message.type === 'compaction' && message.status === 'completed';

// Tells if a reply ended with no tokens, because of an interruption or an error. opencode adds an idle message when a turn
// stops, also when the user interrupts a reply that has no completed time.
function hasFailedReply(messages: ReadonlyArray<SessionMessage>): boolean {
  const idleIndex = messages.findLastIndex(({ type }) => type === 'idle');
  return messages.some(
    (message, index) =>
      message.type === 'assistant' &&
      message.tokens === undefined &&
      (message.time.completed !== undefined || index < idleIndex),
  );
}

// The messages before the revert. After a resume, opencode holds only the newest messages, so the first reverted message
// can be older than all of them. No message counts then.
function beforeRevert(
  messages: ReadonlyArray<SessionMessage>,
  revertedFrom: string | undefined,
): ReadonlyArray<SessionMessage> {
  if (revertedFrom === undefined) {
    return messages;
  }
  const end = messages.findIndex(({ id }) => id === revertedFrom);
  return end === -1 ? [] : messages.slice(0, end);
}

// The values come from the last reply with tokens after the last completed compaction. A reply that runs has no tokens,
// so it keeps the values of the reply before it.
export function contextUsage({
  messages,
  revertedFrom,
  models,
  selectedModel,
}: SessionData): Usage {
  const counted = beforeRevert(messages(), revertedFrom());
  const compactionIndex = counted.findLastIndex(isCompletedCompaction);
  const afterCompaction = counted.slice(compactionIndex + 1);
  const reply = afterCompaction.findLast(hasTokens);
  const limit = limitOf(models(), reply?.model ?? selectedModel());
  if (reply === undefined) {
    return { state: compactionIndex === -1 ? 'empty' : 'compacted', parts: NO_TOKENS, limit };
  }
  const later = afterCompaction.slice(afterCompaction.lastIndexOf(reply) + 1);
  return {
    state: hasFailedReply(later) ? 'old' : 'current',
    parts: partsOf(reply.tokens),
    limit,
  };
}
