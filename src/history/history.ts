import type { SessionMessage } from '../host.ts';
import { beforeNewer, hasGap } from '../join-messages.ts';

export type Messages = ReadonlyArray<SessionMessage>;

// What the Plugin knows of the history of a session:
// - `not-started`: the Plugin did not send the first request.
// - `loading`: a request runs, also a request that closes a gap.
// - `partial`: the server can have older messages than the loaded ones.
// - `complete`: the Plugin loaded all messages up to the start of the session. New messages do not change this state.
// - `failed`: a request failed. The Plugin loads no older page of the session. It still closes a later gap.
export type HistoryState = 'not-started' | 'loading' | 'partial' | 'complete' | 'failed';

// The loaded messages of a session.
export type History = {
  readonly state: HistoryState;
  // They have no gap.
  readonly messages: Messages;
  // The loaded messages after a gap. The list is empty when no gap is open.
  readonly newer: Messages;
  // True after a failed request while the server can have older messages. The Plugin then loads no older page.
  readonly searchFailed: boolean;
  // `cursor` gives the page after the loaded messages. With no cursor, the next page is the first one.
  readonly cursor?: string | undefined;
  // The id of the oldest message that the server gave. It is undefined while `messages` is empty. `cursor` is correct only while the server has this message.
  readonly oldest?: string | undefined;
};

export type Page = {
  readonly messages: Messages;
  // It is undefined for the last page.
  readonly cursor: string | undefined;
};

export const NO_MESSAGES: Messages = [];
export const NOT_LOADED: History = {
  state: 'not-started',
  messages: NO_MESSAGES,
  newer: NO_MESSAGES,
  searchFailed: false,
};

// The state while no request runs and no request for a gap failed.
export function stateAt({
  cursor,
  searchFailed,
}: Pick<History, 'cursor' | 'searchFailed'>): HistoryState {
  if (cursor === undefined) {
    return 'complete';
  }
  return searchFailed ? 'failed' : 'partial';
}

// The history that has only the messages of 1 or more pages.
export const historyOf = ({ messages, cursor }: Page, searchFailed: boolean): History => ({
  state: stateAt({ cursor, searchFailed }),
  messages,
  newer: NO_MESSAGES,
  searchFailed,
  cursor,
  oldest: messages[0]?.id,
});

// The history after the newest pages arrived, or undefined while a gap is still there. `next` is the id of the message that
// directly follows the messages of `history`.
export function historyWith(
  history: History,
  next: string | undefined,
  pages: Page,
): History | undefined {
  const { messages, searchFailed } = history;
  const start = { messages, next };
  const older = beforeNewer(start, pages.messages);
  if (older !== undefined) {
    // A loaded message can be from a time when its reply still ran, so the new page replaces it.
    return {
      ...history,
      state: stateAt(history),
      messages: [...older, ...pages.messages],
      newer: NO_MESSAGES,
      oldest: history.oldest ?? pages.messages[0]?.id,
    };
  }
  // The new pages start before the loaded messages, or they have the full session. With no loaded messages, 1 page is
  // sufficient.
  return pages.cursor === undefined || messages.length === 0 || !hasGap(start, pages.messages)
    ? historyOf(pages, searchFailed)
    : undefined;
}
