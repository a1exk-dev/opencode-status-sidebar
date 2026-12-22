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

// The part of `loaded` that is older than the messages of `held`. opencode loads more messages when the user scrolls up.
// `held` can then start before `loaded` or in a gap of `loaded`, so the first common message gives the end.
export function olderThanHeld(loaded: Messages, held: Messages): Messages {
  const ids = new Set(held.map(({ id }) => id));
  const end = loaded.findIndex(({ id }) => ids.has(id));
  return end === -1 ? loaded : loaded.slice(0, end);
}

// All messages of the 2 lists, each message 1 time. For a common message, it gives the one of `second`. Between 2 common
// messages, and with no common message, the messages of `first` are the older ones.
export function mergeMessages(first: Messages, second: Messages): Messages {
  const positions = new Map(first.map(({ id }, index) => [id, index]));
  const merged: Array<SessionMessage> = [];
  // The number of messages of `first` that are in `merged`.
  let taken = 0;
  // The messages of `second` after its last common message.
  let rest: Array<SessionMessage> = [];
  for (const message of second) {
    const position = positions.get(message.id);
    if (position === undefined) {
      rest.push(message);
    } else {
      merged.push(...first.slice(taken, position), ...rest, message);
      taken = Math.max(taken, position + 1);
      rest = [];
    }
  }
  return [...merged, ...first.slice(taken), ...rest];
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
