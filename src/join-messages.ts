import type { SessionMessage } from './host.ts';
import { messagesBefore } from './messages-before.ts';

type Messages = ReadonlyArray<SessionMessage>;

// The start of the history of a session. `next` is the id of the message that directly follows `messages`, when the Plugin
// saw it.
export type Start = { readonly messages: Messages; readonly next: string | undefined };

// Each function here gets lists that go from old to new.

const haveCommonMessage = (first: Messages, second: Messages): boolean => {
  const ids = new Set(first.map(({ id }) => id));
  return second.some(({ id }) => ids.has(id));
};

// The part of `loaded` that is older than the oldest message of `held`.
export function olderThanHeld(loaded: Messages, held: Messages): Messages {
  const oldest = held[0];
  if (oldest === undefined) {
    return loaded;
  }
  const older = messagesBefore(loaded, oldest.id);
  if (older !== undefined) {
    return older;
  }
  // opencode loads more messages when the user scrolls up. `held` can then start before `loaded`.
  return haveCommonMessage(held, loaded) ? [] : loaded;
}

// Tells if messages can be absent between `start` and the newer messages `newer`.
export const hasGap = (start: Start, newer: Messages): boolean =>
  newer.length > 0 && newer[0]?.id !== start.next && !haveCommonMessage(start.messages, newer);

// The messages of `start` that are older than `newer`, when `newer` starts inside `start` or directly after it. Else it is
// undefined.
export const beforeNewer = ({ messages, next }: Start, newer: Messages): Messages | undefined => {
  const oldest = newer[0];
  if (oldest === undefined) {
    return undefined;
  }
  return oldest.id === next ? messages : messagesBefore(messages, oldest.id);
};
