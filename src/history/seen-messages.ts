import { createSignal } from 'solid-js';
import { mergeMessages } from '../join-messages.ts';
import { keptMessage } from '../kept-message.ts';
import { messagesBefore } from '../messages-before.ts';
import { withoutRunningCalls } from '../tool-calls.ts';
import type { History, Messages } from './history.ts';
import { NO_MESSAGES } from './history.ts';

// The messages of 1 session that the Plugin saw live, so that they stay after opencode drops them. They can have gaps. Only
// the Sidebar uses them. They do not change which pages the Plugin loads.
export type SeenMessages = {
  // Adds the messages that opencode holds. `copies` is a result of `seenCopies`.
  readonly add: (copies: Messages) => void;
  // Forgets all messages except `copies`. The server gave the newest messages, and they replace the older copies.
  readonly reset: (copies: Messages) => void;
  // Forgets the message `to` and all messages after it. When no list has `to`, it forgets all messages, because the Plugin
  // cannot know which of them opencode removed.
  readonly removeFrom: (to: string, history: History) => void;
  // The seen messages, from old to new.
  readonly list: () => Messages;
  // The seen messages and all messages of `history`, from old to new, each message 1 time.
  readonly listWith: (history: History) => Messages;
};

// Copies of the messages that opencode holds. The Plugin can miss the end of a skill load or an MCP call that runs, so the
// copies do not have it.
export const seenCopies = (held: Messages, isRunning: boolean): Messages =>
  held.map((message) => {
    const copy = keptMessage(message);
    return isRunning && copy.type === 'assistant'
      ? { ...copy, content: withoutRunningCalls(copy.content) }
      : copy;
  });

const isFinished = (message: Messages[number]): boolean =>
  message.type !== 'assistant' || message.time.completed !== undefined;

export function createSeenMessages(): SeenMessages {
  let seen = NO_MESSAGES;
  // `add` does not notify the readers, because opencode then holds all new messages of `seen`.
  const [changed, notify] = createSignal(undefined, { equals: false });
  const listWith = ({ messages, newer }: History): Messages => {
    changed();
    const copies = new Map(seen.map((message) => [message.id, message]));
    return mergeMessages(mergeMessages(messages, seen), newer).map((message) => {
      const copy = copies.get(message.id);
      // A page can be from before the end of a reply that the Plugin saw, or from after an end that the Plugin missed.
      return copy !== undefined && (isFinished(copy) || !isFinished(message)) ? copy : message;
    });
  };
  return {
    add: (copies) => {
      seen = mergeMessages(seen, copies);
    },
    reset: (copies) => {
      seen = copies;
      notify();
    },
    removeFrom: (to, history) => {
      const left = new Set((messagesBefore(listWith(history), to) ?? []).map(({ id }) => id));
      seen = seen.filter(({ id }) => left.has(id));
      notify();
    },
    list: () => seen,
    listWith,
  };
}
