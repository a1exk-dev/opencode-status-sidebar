import { olderThanHeld } from '../join-messages.ts';
import { messagesBefore } from '../messages-before.ts';
import type { History, Messages } from './history.ts';
import { NO_MESSAGES } from './history.ts';

// A completed revert: `to` is the first message that opencode removed. `held` has the messages that opencode held before the
// removal.
export type Removal = { readonly to: string; readonly held: Messages };

// The part of `loaded` that stays. The ids of opencode do not always increase with the time, so only the position of `to`
// tells which messages are older. When `to` is in neither list, it is older than all of them.
const beforeRemoved = (loaded: Messages, { to, held }: Removal): Messages =>
  messagesBefore([...olderThanHeld(loaded, held), ...held], to) ?? NO_MESSAGES;

// The part of `history` that stays after a completed revert. For a cursor of a removed message, the server gives an empty
// page, which looks like the start of the session. The loading then starts again with the first page.
export function historyAfter(history: History, removal: Removal): History {
  if (history.oldest === undefined) {
    return history;
  }
  const messages = beforeRemoved(history.messages, removal);
  if (messages.some(({ id }) => id === history.oldest)) {
    return { ...history, messages, newer: NO_MESSAGES };
  }
  return {
    state: history.searchFailed ? 'failed' : 'partial',
    messages: NO_MESSAGES,
    newer: NO_MESSAGES,
    searchFailed: history.searchFailed,
  };
}

// The messages after an open gap that stay after a completed revert. It is undefined when the revert also removed the gap.
export function newerAfter(history: History, { to, held }: Removal): Messages | undefined {
  // When `to` is in neither list, it is in the gap or older than all loaded messages. The Plugin cannot know which of the 2.
  return messagesBefore(history.messages, to) === undefined
    ? messagesBefore([...olderThanHeld(history.newer, held), ...held], to)
    : undefined;
}
