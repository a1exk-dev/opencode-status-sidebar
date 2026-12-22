import { createEffect, createSignal, onCleanup, untrack } from 'solid-js';
import { deliveredMessages } from './delivered-messages.ts';
import type { Host, SessionMessage } from './host.ts';
import type { Start } from './join-messages.ts';
import { beforeNewer, hasGap, olderThanHeld } from './join-messages.ts';
import { keptMessage } from './kept-message.ts';
import { messagesBefore } from './messages-before.ts';
import { releaseAll } from './release-all.ts';

type Messages = ReadonlyArray<SessionMessage>;

// The messages that the Plugin loads from the server. After a resume, opencode holds only the newest messages.
export type LoadedMessages = {
  // Loads the first page of a session, which has the newest messages, one time. Until the Solid owner ends, it also closes
  // each gap between the loaded messages and the messages that opencode holds. A gap appears when opencode dropped the
  // messages of the session and then holds only the newest ones again.
  readonly follow: (sessionID: string, following: Following) => void;
  // Asks for the next older page of a session. It sends a request only while the state is `partial`. When a gap is open, the
  // request closes the gap first, because the gap has the newest messages.
  readonly loadMore: (sessionID: string) => void;
  // The loaded messages of a session that are older than the messages that opencode holds, from old to new. A Solid reader
  // gets them when they arrive.
  readonly list: (sessionID: string) => Messages;
  readonly state: (sessionID: string) => HistoryState;
  readonly stop: () => void;
};

// What the Plugin does while opencode holds no message of a session, but the session has messages that are not in the loaded
// ones:
// - `wait`: opencode loads the newest messages again, as for the session on the screen.
// - `load`: opencode does not load them again, as for a subagent, so the Plugin loads them. `newestCall` gives the time of the
//   newest call that started or continued the subagent. A new call tells that the subagent has new messages.
export type Following =
  | { readonly whenDropped: 'wait' }
  | { readonly whenDropped: 'load'; readonly newestCall: () => number };

// What the Plugin knows of the history of a session:
// - `not-started`: the Plugin did not send the first request.
// - `loading`: a request runs, also a request that closes a gap.
// - `partial`: the server can have older messages than the loaded ones.
// - `complete`: the Plugin loaded all messages up to the start of the session. New messages do not change this state.
// - `failed`: a request failed. The Plugin loads no older page of the session. It still closes a later gap.
export type HistoryState = 'not-started' | 'loading' | 'partial' | 'complete' | 'failed';

type History = {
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

// A completed revert: `to` is the first message that opencode removed.
type Removal = { readonly to: string; readonly held: Messages };

// A request for a page. `removals` has the completed reverts during a request for the first page, because the result can be
// from before them. After a completed revert, a request that closes a gap starts again.
// `isUnseen` tells that the Plugin stopped to follow the session during the request, while opencode worked in it.
type Request = {
  readonly closesGap: boolean;
  removals: ReadonlyArray<Removal>;
  isUnseen: boolean;
};

// Why an unfinished reply can be complete on the server: opencode does not work in the session, or a newer message arrived.
type ReplyEnd = 'idle' | 'newer-message';

type Page = {
  readonly messages: Messages;
  // It is undefined for the last page.
  readonly cursor: string | undefined;
};

// The size of a page, which is the maximum of the server. A smaller page is the last one.
const LIMIT = 200;
const NO_MESSAGES: Messages = [];
const NOT_LOADED: History = {
  state: 'not-started',
  messages: NO_MESSAGES,
  newer: NO_MESSAGES,
  searchFailed: false,
};
const WAIT: Following = { whenDropped: 'wait' };
const NO_PAGE: Page = { messages: NO_MESSAGES, cursor: undefined };
// Tells that the next message that opencode holds directly follows the loaded messages.
const ANY = Symbol('any');
// Tells that opencode worked in the session while the Plugin did not follow it, so the next message is not known.
const UNSEEN = Symbol('unseen');

// The state while no request runs and no request for a gap failed.
const stateAt = ({
  cursor,
  searchFailed,
}: Pick<History, 'cursor' | 'searchFailed'>): HistoryState => {
  if (cursor === undefined) {
    return 'complete';
  }
  return searchFailed ? 'failed' : 'partial';
};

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
    return { ...history, messages, newer: NO_MESSAGES };
  }
  return {
    state: history.searchFailed ? 'failed' : 'partial',
    messages: NO_MESSAGES,
    newer: NO_MESSAGES,
    searchFailed: history.searchFailed,
  };
}

// The history after the newest pages arrived, or undefined while a gap is still there. `next` is the id of the message that
// directly follows the messages of `history`.
function historyWith(
  history: History,
  next: string | undefined,
  { messages: newer, cursor }: Page,
): History | undefined {
  const { searchFailed } = history;
  const start = { messages: history.messages, next };
  const older = beforeNewer(start, newer);
  if (older !== undefined) {
    // A loaded message can be from a time when its reply still ran, so the new page replaces it.
    return {
      state: stateAt(history),
      messages: [...older, ...newer],
      newer: NO_MESSAGES,
      searchFailed,
      cursor: history.cursor,
      oldest: history.oldest ?? newer[0]?.id,
    };
  }
  // The new pages start before the loaded messages, or they have the full session. With no loaded messages, 1 page is
  // sufficient.
  return cursor === undefined || history.messages.length === 0 || !hasGap(start, newer)
    ? {
        state: stateAt({ cursor, searchFailed }),
        messages: newer,
        newer: NO_MESSAGES,
        searchFailed,
        cursor,
        oldest: newer[0]?.id,
      }
    : undefined;
}

// Keeps the messages of all sessions, so a return to a session tab loads only the pages of a gap. Until `stop`, a completed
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
    heldBefore.set(sessionID, deliveredMessages(data.session, sessionID).map(keptMessage));
  };
  // The id of the message that directly follows the loaded messages of each session, when the Plugin saw it. It is `ANY` after
  // the newest page arrived and after a completed revert, because no message can be absent then. opencode can hold only
  // messages that are not in the loaded messages, for example a new prompt. This id then tells that there is no gap.
  const nextIDs = new Map<string, string | typeof ANY | typeof UNSEEN>();
  const startOf = (sessionID: string): Start => {
    const next = nextIDs.get(sessionID);
    return {
      messages: historyOf(sessionID).messages,
      next: typeof next === 'string' ? next : undefined,
    };
  };
  const isApart = (sessionID: string, held: Messages): boolean =>
    nextIDs.get(sessionID) !== ANY && hasGap(startOf(sessionID), held);
  // Tells if the session has or can have messages after the loaded ones. While opencode holds no message of the session, these
  // messages are absent.
  const hasNext = (sessionID: string): boolean => {
    const next = nextIDs.get(sessionID);
    return next !== undefined && next !== ANY;
  };
  // The sessions with a failed request for the newest messages, each with the id of the oldest message that opencode held
  // after that. While opencode holds this message, the Plugin sends no other request. The id is undefined until opencode
  // holds a message.
  const failedAt = new Map<string, string | undefined>();
  // Notes a failed request for the newest messages of a session.
  const failNewest = (sessionID: string): void => {
    failedAt.set(sessionID, deliveredMessages(data.session, sessionID)[0]?.id);
    if (!hasNext(sessionID)) {
      nextIDs.set(sessionID, UNSEEN);
    }
  };
  // Tells if the last request for the newest messages failed and opencode did not drop the messages of the session after that.
  const mustWait = (sessionID: string, held: Messages): boolean => {
    const id = failedAt.get(sessionID);
    if (!failedAt.has(sessionID) || (id !== undefined && !held.some((one) => one.id === id))) {
      failedAt.delete(sessionID);
      return false;
    }
    failedAt.set(sessionID, held[0]?.id);
    return true;
  };
  // The reason for the last request for the newest messages of each session, when an unfinished reply can have that reason.
  // A reply that a crash stopped never ends, so each reason starts only 1 request.
  const readAfter = new Map<string, ReplyEnd>();
  // Tells why the newest loaded reply can be out of date. opencode ignores the events of a reply that it does not hold, so the
  // loaded copy of an unfinished reply stays as it was. It is undefined when the copy is correct.
  const replyEnd = (sessionID: string, held: Messages): ReplyEnd | undefined => {
    const { messages } = historyOf(sessionID);
    const reply = messages.findLast((message) => message.type === 'assistant');
    if (
      reply === undefined ||
      reply.time.completed !== undefined ||
      held.some(({ id }) => id === reply.id)
    ) {
      return undefined;
    }
    if (data.session.status(sessionID) !== 'running') {
      return 'idle';
    }
    const newest = held.at(-1);
    return newest === undefined || messages.some(({ id }) => id === newest.id)
      ? undefined
      : 'newer-message';
  };
  const read = async (sessionID: string, cursor: string | undefined): Promise<Page> => {
    // There is no filter for the message type, because the user messages separate the turns.
    const page = await client.message.list({
      sessionID,
      limit: LIMIT,
      ...(cursor === undefined ? { order: 'desc' } : { cursor }),
    });
    return {
      messages: page.data.map(keptMessage).toReversed(),
      cursor: page.data.length < LIMIT ? undefined : (page.cursor.next ?? undefined),
    };
  };
  const loadPage = async (sessionID: string, request: Request): Promise<void> => {
    const result = await read(sessionID, historyOf(sessionID).cursor).catch(() => undefined);
    if (requests.get(sessionID) !== request) {
      return;
    }
    requests.delete(sessionID);
    const history = historyOf(sessionID);
    if (result === undefined) {
      if (history.messages.length === 0) {
        // The messages that opencode holds are sufficient.
        heldBefore.delete(sessionID);
        failNewest(sessionID);
      }
      setHistory(sessionID, { ...history, state: 'failed', searchFailed: true });
      return;
    }
    const page = request.removals.reduce<History>(historyAfter, {
      ...result,
      searchFailed: false,
      state: stateAt({ ...result, searchFailed: false }),
      newer: NO_MESSAGES,
      oldest: result.messages[0]?.id,
    });
    if (history.oldest === undefined) {
      nextIDs.set(sessionID, request.isUnseen ? UNSEEN : ANY);
    }
    // A revert can be active from before the start of the Plugin.
    noteHeld(sessionID);
    setHistory(sessionID, {
      ...page,
      messages: [...olderThanHeld(page.messages, history.messages), ...history.messages],
      newer: history.newer,
      oldest: page.oldest ?? history.oldest,
    });
  };
  // Loads the newest pages until they reach the loaded messages.
  const loadNewest = async (sessionID: string, request: Request, loaded: Page): Promise<void> => {
    const page = await read(sessionID, loaded.cursor).catch(() => undefined);
    if (requests.get(sessionID) !== request) {
      return;
    }
    const history = historyOf(sessionID);
    if (page === undefined) {
      requests.delete(sessionID);
      failNewest(sessionID);
      setHistory(sessionID, {
        ...history,
        state: 'failed',
        searchFailed: history.searchFailed || history.cursor !== undefined,
      });
      return;
    }
    noteHeld(sessionID);
    const pages = { messages: [...page.messages, ...loaded.messages], cursor: page.cursor };
    const joined = historyWith(history, startOf(sessionID).next, pages);
    const held = deliveredMessages(data.session, sessionID);
    if (
      joined === undefined &&
      held.length > 0 &&
      !isApart(sessionID, held) &&
      replyEnd(sessionID, held) === undefined
    ) {
      // The user scrolled up to the loaded messages, so opencode holds the messages of the gap.
      requests.delete(sessionID);
      setHistory(sessionID, { ...history, state: stateAt(history), newer: NO_MESSAGES });
      return;
    }
    if (joined === undefined) {
      // After a failed request, `newer` can have messages from before the new pages.
      const newer = [...olderThanHeld(history.newer, pages.messages), ...pages.messages];
      setHistory(sessionID, { ...history, newer });
      await loadNewest(sessionID, request, pages);
      return;
    }
    requests.delete(sessionID);
    nextIDs.set(sessionID, request.isUnseen ? UNSEEN : ANY);
    setHistory(sessionID, joined);
  };
  // The value of the last call of `follow` for each session.
  const followings = new Map<string, Following>();
  // The time of the newest call for each subagent at the last request for its newest messages.
  const callAtRead = new Map<string, number>();
  const newestCallOf = (sessionID: string): number => {
    const following = followings.get(sessionID) ?? WAIT;
    return following.whenDropped === 'load' ? following.newestCall() : 0;
  };
  const startRequest = (sessionID: string, history: History, closesGap = false): void => {
    const request: Request = { closesGap, removals: [], isUnseen: false };
    if (closesGap || history.cursor === undefined) {
      // The request reads the newest messages.
      failedAt.delete(sessionID);
      callAtRead.set(sessionID, newestCallOf(sessionID));
      if (data.session.status(sessionID) !== 'running') {
        readAfter.set(sessionID, 'idle');
      }
    }
    requests.set(sessionID, request);
    setHistory(sessionID, { ...history, state: 'loading' });
    void (closesGap ? loadNewest(sessionID, request, NO_PAGE) : loadPage(sessionID, request));
  };
  // Tells if a request for a different subagent runs. The Plugin sends the requests for the subagents one after the other.
  const isOtherSubagentLoading = (sessionID: string): boolean =>
    requests.keys().some((id) => id !== sessionID && followings.get(id)?.whenDropped === 'load');
  // Loads the newest messages again when there is a gap or when the newest reply is out of date. Else it keeps the id of the
  // message after the loaded messages.
  const closeGap = (sessionID: string): void => {
    const { whenDropped } = followings.get(sessionID) ?? WAIT;
    const hasNewCall = newestCallOf(sessionID) > (callAtRead.get(sessionID) ?? 0);
    const history = historyOf(sessionID);
    const canStart =
      history.state === 'complete' ||
      history.state === 'failed' ||
      (history.state === 'partial' && history.oldest !== undefined);
    const held = deliveredMessages(data.session, sessionID);
    if (data.session.status(sessionID) === 'running' && readAfter.get(sessionID) === 'idle') {
      readAfter.delete(sessionID);
    }
    if (!canStart || (!hasNewCall && mustWait(sessionID, held))) {
      return;
    }
    const isDropped =
      held.length === 0 && whenDropped === 'load' && (hasNewCall || hasNext(sessionID));
    // opencode loads the messages of the session on the screen again.
    const end = held.length === 0 && whenDropped === 'wait' ? undefined : replyEnd(sessionID, held);
    const isOutOfDate = end !== undefined && end !== readAfter.get(sessionID);
    const mustLoad = isDropped || isOutOfDate || isApart(sessionID, held);
    if (mustLoad && whenDropped === 'load' && isOtherSubagentLoading(sessionID)) {
      if (!hasNext(sessionID)) {
        // opencode can drop the messages again before the turn of this subagent.
        nextIDs.set(sessionID, UNSEEN);
      }
      // The end of that request changes the histories, and the effect of `follow` then runs again.
      return;
    }
    if (end === undefined) {
      readAfter.delete(sessionID);
    } else {
      readAfter.set(sessionID, end);
    }
    if (mustLoad) {
      noteHeld(sessionID);
      startRequest(sessionID, history, true);
      return;
    }
    const newest = history.messages.at(-1)?.id;
    const position = held.findIndex(({ id }) => id === newest);
    // With no common message, `held` starts directly after the loaded messages.
    const next = held[position + 1];
    if (next !== undefined && (position !== -1 || nextIDs.get(sessionID) === ANY)) {
      nextIDs.set(sessionID, next.id);
    }
  };
  // Applies a completed revert while a gap is open and the loaded messages before the gap stay. Tells if it did that.
  const removeAfterGap = (sessionID: string, { to, held }: Removal): boolean => {
    const history = historyOf(sessionID);
    if (!isApart(sessionID, held) || messagesBefore(history.messages, to) !== undefined) {
      return false;
    }
    // When `to` is not here, it is in the gap or older than all loaded messages. The Plugin cannot know which of the 2.
    const newer = messagesBefore([...olderThanHeld(history.newer, held), ...held], to);
    if (newer === undefined) {
      return false;
    }
    const left = { ...history, newer };
    if (requests.get(sessionID)?.closesGap === true) {
      // The result can be from before the revert, and the server can have no message for the cursor.
      startRequest(sessionID, left, true);
    } else {
      setHistory(sessionID, left);
    }
    return true;
  };
  const stop = releaseAll([
    data.on('session.revert.staged', ({ data: { sessionID } }) => {
      if (heldBefore.has(sessionID)) {
        noteHeld(sessionID);
      }
    }),
    data.on('session.revert.committed', ({ data: { sessionID, to } }) => {
      if (failedAt.has(sessionID)) {
        // opencode removed messages, but it did not drop the others.
        failedAt.set(sessionID, undefined);
      }
      const held = heldBefore.get(sessionID);
      if (held === undefined) {
        return;
      }
      const removal = { to, held };
      if (removeAfterGap(sessionID, removal)) {
        return;
      }
      const request = requests.get(sessionID);
      let history = historyOf(sessionID);
      if (request?.closesGap === true) {
        // The revert removed the gap.
        history = { ...history, state: stateAt(history) };
      } else if (request !== undefined && history.cursor === undefined) {
        request.removals = [...request.removals, removal];
        return;
      }
      nextIDs.set(sessionID, ANY);
      const next = historyAfter(history, removal);
      if (next.state !== 'loading') {
        // The cursor of a request that runs is no longer correct, so its result does not count.
        requests.delete(sessionID);
      }
      setHistory(sessionID, next);
    }),
    // The result of a request that runs then starts no other request.
    () => requests.clear(),
  ]);
  return {
    follow: (sessionID, following) => {
      followings.set(sessionID, following);
      if (!histories().has(sessionID)) {
        noteHeld(sessionID);
        startRequest(sessionID, NOT_LOADED);
      }
      if (nextIDs.get(sessionID) === ANY) {
        // The Plugin did not see the messages since the last time.
        nextIDs.delete(sessionID);
      }
      let active = true;
      onCleanup(() => {
        active = false;
        if (data.session.status(sessionID) !== 'running') {
          return;
        }
        const request = requests.get(sessionID);
        if (request !== undefined) {
          request.isUnseen = true;
        }
        if (!hasNext(sessionID)) {
          nextIDs.set(sessionID, UNSEEN);
        }
      });
      createEffect(() => {
        // These reads start the effect again after each change.
        historyOf(sessionID);
        deliveredMessages(data.session, sessionID);
        data.session.status(sessionID);
        newestCallOf(sessionID);
        // opencode can remove the messages of a completed revert before it tells the Plugin. The microtask runs after the 2
        // changes, so the revert does not look like a gap.
        queueMicrotask(() => {
          if (active) {
            closeGap(sessionID);
          }
        });
      });
    },
    loadMore: (sessionID) => {
      // The caller can be an effect. It must not start again after each new message.
      untrack(() => {
        if (historyOf(sessionID).state !== 'partial') {
          return;
        }
        // The requests of a long history follow each other directly, so a gap can wait only here.
        closeGap(sessionID);
        const history = historyOf(sessionID);
        if (history.state === 'partial') {
          startRequest(sessionID, history);
        }
      });
    },
    list: (sessionID) => {
      const { messages, newer } = historyOf(sessionID);
      const held = deliveredMessages(data.session, sessionID);
      return [...olderThanHeld(messages, held), ...olderThanHeld(newer, held)];
    },
    state: (sessionID) => historyOf(sessionID).state,
    stop,
  };
}
