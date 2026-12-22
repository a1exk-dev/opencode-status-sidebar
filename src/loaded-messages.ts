import { createSignal } from 'solid-js';
import { deliveredMessages } from './delivered-messages.ts';
import type { Host, SessionMessage } from './host.ts';
import { messagesBefore } from './messages-before.ts';
import { releaseAll } from './release-all.ts';

type Messages = ReadonlyArray<SessionMessage>;

// The messages that the Plugin loads from the server. After a resume, opencode holds only the newest messages.
export type LoadedMessages = {
  // Asks for the first page of a session, which has the newest messages. Only the first call for a session sends a request.
  readonly load: (sessionID: string) => void;
  // Asks for the next older page of a session. It sends a request only while the state is `partial`.
  readonly loadMore: (sessionID: string) => void;
  // The loaded messages of a session, from old to new. A Solid reader gets them when they arrive.
  readonly list: (sessionID: string) => Messages;
  readonly state: (sessionID: string) => HistoryState;
  readonly stop: () => void;
};

// What the Plugin knows of the history of a session:
// - `loading`: a request runs, or the first request did not start yet.
// - `partial`: the server can have older messages than the loaded ones.
// - `complete`: the Plugin loaded all messages up to the start of the session.
// - `failed`: a request failed. The Plugin sends no other request for the session.
export type HistoryState = 'loading' | 'partial' | 'complete' | 'failed';

type History = {
  readonly state: HistoryState;
  readonly messages: Messages;
  // `cursor` gives the page after the loaded messages. With no cursor, the next page is the first one.
  readonly cursor?: string | undefined;
  // The id of the oldest message that the server gave. It is undefined while `messages` is empty. `cursor` is correct only while the server has this message.
  readonly oldest?: string | undefined;
};

// A completed revert: `to` is the first message that opencode removed.
type Removal = { readonly to: string; readonly held: Messages };

// A request for a page. `removals` has the completed reverts during a request for the first page, because the result can be
// from before them.
type Request = { removals: ReadonlyArray<Removal> };

// The size of a page, which is the maximum of the server. A smaller page is the last one.
const LIMIT = 200;
const NO_MESSAGES: Messages = [];
const NOT_LOADED: History = { state: 'loading', messages: NO_MESSAGES };

// The part of `loaded` that stays after opencode removed the message `to` and all messages after it. `held` has the messages
// that opencode held before the removal. The ids of opencode do not always increase with the time, so only the position
// of `to` tells which messages are older. When `to` is in neither list, it is older than all of them.
function beforeRemoved(loaded: Messages, { to, held }: Removal): Messages {
  return messagesBefore([...olderThanHeld(loaded, held), ...held], to) ?? NO_MESSAGES;
}

// The part of `history` that stays after a completed revert. For a cursor of a removed message, the server gives an empty
// page, which looks like the start of the session. The loading then starts again with the first page.
function historyAfter(history: History, removal: Removal): History {
  if (history.oldest === undefined) {
    return history;
  }
  const messages = beforeRemoved(history.messages, removal);
  if (messages.some(({ id }) => id === history.oldest)) {
    return { ...history, messages };
  }
  return { state: history.state === 'failed' ? 'failed' : 'partial', messages: NO_MESSAGES };
}

// Keeps the messages of all sessions, so a return to a session tab loads no page again. Until `stop`, a completed
// revert removes its messages, also in a session that is not on the screen.
export function createLoadedMessages({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'message'>;
  readonly data: Pick<Host['data'], 'on' | 'session'>;
}): LoadedMessages {
  const [histories, setHistories] = createSignal<ReadonlyMap<string, History>>(new Map());
  const historyOf = (sessionID: string): History => histories().get(sessionID) ?? NOT_LOADED;
  const setHistory = (sessionID: string, history: History): void => {
    setHistories((all) => new Map(all).set(sessionID, history));
  };
  // The request that runs for each session. A session has a maximum of 1.
  const requests = new Map<string, Request>();
  // The messages that opencode held at the last start of a revert, by session. A session with a failed
  // first request has no entry, because it has no loaded messages. opencode can remove the messages before it tells the
  // Plugin that the revert is complete.
  const heldBefore = new Map<string, Messages>();
  const noteHeld = (sessionID: string): void => {
    // opencode changes the same list, so the Plugin keeps a copy.
    heldBefore.set(sessionID, [...deliveredMessages(data.session, sessionID)]);
  };
  const read = async (sessionID: string, { cursor }: History): Promise<History> => {
    // There is no filter for the message type, because the user messages separate the turns.
    const page = await client.message.list({
      sessionID,
      limit: LIMIT,
      ...(cursor === undefined ? { order: 'desc' } : { cursor }),
    });
    const next = page.data.length < LIMIT ? undefined : (page.cursor.next ?? undefined);
    return {
      state: next === undefined ? 'complete' : 'partial',
      messages: page.data.toReversed(),
      cursor: next,
      oldest: page.data.at(-1)?.id,
    };
  };
  const loadPage = async (sessionID: string, request: Request): Promise<void> => {
    const result = await read(sessionID, historyOf(sessionID)).catch(() => undefined);
    if (requests.get(sessionID) !== request) {
      return;
    }
    requests.delete(sessionID);
    const history = historyOf(sessionID);
    if (result === undefined) {
      if (history.messages.length === 0) {
        // The messages that opencode holds are sufficient.
        heldBefore.delete(sessionID);
      }
      setHistory(sessionID, { ...history, state: 'failed' });
      return;
    }
    const page = request.removals.reduce(historyAfter, result);
    // A revert can be active from before the start of the Plugin.
    noteHeld(sessionID);
    setHistory(sessionID, {
      ...page,
      messages: [...olderThanHeld(page.messages, history.messages), ...history.messages],
      oldest: page.oldest ?? history.oldest,
    });
  };
  const startRequest = (sessionID: string, history: History): void => {
    const request: Request = { removals: [] };
    requests.set(sessionID, request);
    setHistory(sessionID, { ...history, state: 'loading' });
    void loadPage(sessionID, request);
  };
  const stop = releaseAll([
    data.on('session.revert.staged', ({ data: { sessionID } }) => {
      if (heldBefore.has(sessionID)) {
        noteHeld(sessionID);
      }
    }),
    data.on('session.revert.committed', ({ data: { sessionID, to } }) => {
      const held = heldBefore.get(sessionID);
      if (held === undefined) {
        return;
      }
      const removal = { to, held };
      const history = historyOf(sessionID);
      const request = requests.get(sessionID);
      if (request !== undefined && history.cursor === undefined) {
        request.removals = [...request.removals, removal];
        return;
      }
      const next = historyAfter(history, removal);
      if (next.state !== 'loading') {
        // The cursor of a request that runs is no longer correct, so its result does not count.
        requests.delete(sessionID);
      }
      setHistory(sessionID, next);
    }),
  ]);
  return {
    load: (sessionID) => {
      if (!histories().has(sessionID)) {
        noteHeld(sessionID);
        startRequest(sessionID, NOT_LOADED);
      }
    },
    loadMore: (sessionID) => {
      const history = historyOf(sessionID);
      if (history.state === 'partial') {
        startRequest(sessionID, history);
      }
    },
    list: (sessionID) => historyOf(sessionID).messages,
    state: (sessionID) => historyOf(sessionID).state,
    stop,
  };
}

// The part of `loaded` that is older than the oldest message of `held`. The 2 lists go from old to new.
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
  const heldIDs = new Set(held.map(({ id }) => id));
  return loaded.some(({ id }) => heldIDs.has(id)) ? NO_MESSAGES : loaded;
}
