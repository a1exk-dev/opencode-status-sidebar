import { batch, createEffect, createMemo, createSignal, onCleanup, untrack } from 'solid-js';
import { deliveredMessages } from '../delivered-messages.ts';
import type { Host } from '../host.ts';
import { olderThanHeld } from '../join-messages.ts';
import { keptMessage } from '../kept-message.ts';
import type { Removal } from './completed-revert.ts';
import { historyAfter, newerAfter } from './completed-revert.ts';
import type { Following, SessionView } from './gap.ts';
import { createGap } from './gap.ts';
import type { History, HistoryState, Messages, Page } from './history.ts';
import { historyOf, historyWith, NO_MESSAGES, NOT_LOADED, stateAt } from './history.ts';
import { readMessagePage } from './message-pages.ts';
import { createSeenMessages, seenCopies } from './seen-messages.ts';
import type { SubagentTurn } from './subagent-turn.ts';

// The loaded messages of 1 session. `LoadedMessages` tells what `follow`, `loadMore`, `list`, and `state` do.
export type SessionHistory = {
  // More than one caller can follow the session at the same time. They share the requests.
  readonly follow: (following: Following) => void;
  readonly loadMore: () => void;
  readonly list: () => Messages;
  readonly state: () => HistoryState;
  // A user started a revert.
  readonly stageRevert: () => void;
  // A new prompt completed a revert. opencode removed the message `to` and all messages after it.
  readonly completeRevert: (to: string) => void;
  // The result of a request that runs then starts no other request.
  readonly stop: () => void;
};

// A request for a page.
type Request = {
  // Tells if the request loads the newest messages up to the loaded messages. After a completed revert, such a request starts
  // again.
  readonly closesGap: boolean;
  // The completed reverts during a request for the first page, because the result can be from before them.
  removals: ReadonlyArray<Removal>;
  // Tells that the Plugin stopped to follow the session during the request, while opencode worked in it.
  isUnseen: boolean;
};

const NO_PAGE: Page = { messages: NO_MESSAGES, cursor: undefined };

export function createSessionHistory({
  sessionID,
  client,
  session,
  turn,
}: {
  readonly sessionID: string;
  readonly client: Pick<Host['client'], 'message'>;
  readonly session: Host['data']['session'];
  readonly turn: SubagentTurn;
}): SessionHistory {
  const [history, setHistory] = createSignal<History>(NOT_LOADED);
  const gap = createGap();
  const seen = createSeenMessages();
  // The callers of `follow` whose Solid owner did not end, from old to new.
  const followers = new Set<Following>();
  // The value of the newest follower, or of the last one while the Plugin does not follow the session.
  let following: Following = { whenDropped: 'wait' };
  let request: Request | undefined;
  // The messages that opencode held at the last start of a revert. It is undefined after a failed first request, because the
  // session then has no loaded messages. opencode can remove the messages before it tells the Plugin that the revert is
  // complete.
  let heldBefore: Messages | undefined;

  const heldNow = (): Messages => deliveredMessages(session, sessionID);
  const isRunning = (): boolean => session.status(sessionID) === 'running';
  const heldCopies = (): Messages => seenCopies(heldNow(), isRunning());
  const noteHeld = (): void => {
    // opencode changes the same list, so the Plugin keeps a copy.
    heldBefore = heldNow().map(keptMessage);
  };
  const view = (current: History): SessionView => ({
    history: current,
    held: heldNow(),
    isRunning: isRunning(),
    following,
  });

  const endRequest = (): void => {
    request = undefined;
    turn.release(sessionID);
  };
  // Reads a page for the request `own`. It gives undefined when the request failed or when it does not count anymore.
  const readFor = async (own: Request, cursor: string | undefined): Promise<Page | undefined> => {
    const page = await readMessagePage(client, sessionID, cursor).catch(() => undefined);
    if (request !== own) {
      return undefined;
    }
    if (page === undefined) {
      const current = history();
      const isEmpty = current.messages.length === 0;
      endRequest();
      if (isEmpty) {
        // The messages that opencode holds are sufficient.
        heldBefore = undefined;
      }
      if (own.closesGap || isEmpty) {
        gap.noteFailure(heldNow());
      }
      // A failed request for a gap does not change that a history is complete.
      const searchFailed = current.searchFailed || !own.closesGap || current.cursor !== undefined;
      setHistory({ ...current, state: 'failed', searchFailed });
    }
    return page;
  };
  // Loads the next older page.
  const loadPage = async (own: Request): Promise<void> => {
    const result = await readFor(own, history().cursor);
    if (result === undefined) {
      return;
    }
    const current = history();
    const page = own.removals.reduce(historyAfter, historyOf(result, false));
    endRequest();
    if (current.oldest === undefined) {
      gap.noteResult(own.isUnseen);
    }
    // A revert can be active from before the start of the Plugin.
    noteHeld();
    batch(() => {
      if (current.oldest === undefined) {
        seen.reset(heldCopies());
      }
      setHistory({
        ...page,
        messages: [...olderThanHeld(page.messages, current.messages), ...current.messages],
        newer: current.newer,
        oldest: page.oldest ?? current.oldest,
      });
    });
  };
  // Loads the newest pages until they reach the loaded messages. `loaded` has the pages of this request.
  const loadNewest = async (own: Request, loaded: Page): Promise<void> => {
    const page = await readFor(own, loaded.cursor);
    if (page === undefined) {
      return;
    }
    noteHeld();
    const current = history();
    const pages = { messages: [...page.messages, ...loaded.messages], cursor: page.cursor };
    const joined = historyWith(current, gap.nextID(), pages);
    if (joined !== undefined) {
      endRequest();
      gap.noteResult(own.isUnseen);
      // After a failed first request, the Plugin loads no older page. The older messages that it saw are then all that it has.
      const older =
        current.messages.length === 0 && joined.state === 'failed'
          ? olderThanHeld(seen.list(), joined.messages)
          : NO_MESSAGES;
      batch(() => {
        seen.reset(heldCopies());
        setHistory({ ...joined, messages: [...older, ...joined.messages] });
      });
      return;
    }
    const now = view(current);
    if (now.held.length > 0 && !gap.isOpen(current.messages, now.held) && !gap.isOutOfDate(now)) {
      // The user scrolled up to the loaded messages, so opencode holds the messages of the gap.
      endRequest();
      setHistory({ ...current, state: stateAt(current), newer: NO_MESSAGES });
      return;
    }
    // After a failed request, `newer` can have messages from before the new pages.
    const newer = [...olderThanHeld(current.newer, pages.messages), ...pages.messages];
    if (followers.size === 0) {
      // No Sidebar plugin needs the messages now. The next `follow` closes the gap.
      endRequest();
      gap.noteUnseen();
      setHistory({ ...current, state: stateAt(current), newer });
      return;
    }
    setHistory({ ...current, newer });
    await loadNewest(own, pages);
  };
  const startRequest = (current: History, closesGap = false): void => {
    const own: Request = { closesGap, removals: [], isUnseen: false };
    if (closesGap || current.cursor === undefined) {
      gap.noteRequest(view(current));
    }
    request = own;
    if (following.whenDropped === 'load') {
      turn.take(sessionID);
    }
    setHistory({ ...current, state: 'loading' });
    void (closesGap ? loadNewest(own, NO_PAGE) : loadPage(own));
  };
  // Loads the newest messages again when that is necessary.
  const closeGap = (): void => {
    const current = view(history());
    if (!gap.mustLoad(current)) {
      gap.noteNext(current);
      return;
    }
    if (following.whenDropped === 'load' && turn.isTaken(sessionID)) {
      // The effect of `follow` runs again when the turn is free. opencode can drop the messages again before that.
      gap.noteUnseen();
      return;
    }
    noteHeld();
    startRequest(current.history, true);
  };

  return {
    follow: (value) => {
      const isReturn = followers.size === 0;
      followers.add(value);
      following = value;
      if (untrack(history).state === 'not-started') {
        noteHeld();
        startRequest(NOT_LOADED);
      }
      if (isReturn) {
        gap.noteReturn();
      }
      // A copy is necessary before each drop, because the Plugin gets no notice before opencode drops the messages.
      const copies = createMemo(heldCopies);
      let active = true;
      onCleanup(() => {
        active = false;
        followers.delete(value);
        const newest = Array.from(followers).at(-1);
        if (newest !== undefined) {
          // A different caller still sees each message.
          following = newest;
        } else if (isRunning()) {
          if (request !== undefined) {
            request.isUnseen = true;
          }
          gap.noteUnseen();
        }
      });
      createEffect(() => {
        // These reads start the effect again after each change.
        view(history());
        copies();
        if (value.whenDropped === 'load') {
          value.newestCall();
          turn.isTaken(sessionID);
        }
        // opencode can remove the messages of a completed revert before it tells the Plugin. The microtask runs after the 2
        // changes, so the revert does not look like a gap.
        queueMicrotask(() => {
          if (active) {
            seen.add(untrack(copies));
            closeGap();
          }
        });
      });
    },
    loadMore: () => {
      // The caller can be an effect. It must not start again after each new message.
      untrack(() => {
        if (history().state !== 'partial') {
          return;
        }
        // The requests of a long history follow each other directly, so a gap can wait only here.
        closeGap();
        const current = history();
        if (current.state === 'partial') {
          startRequest(current);
        }
      });
    },
    list: () => {
      return olderThanHeld(seen.listWith(history()), heldNow());
    },
    state: () => history().state,
    stageRevert: () => {
      // The Plugin possibly does not follow the session now.
      seen.add(heldCopies());
      if (heldBefore !== undefined) {
        noteHeld();
      }
    },
    completeRevert: (to) => {
      gap.noteRevert();
      seen.removeFrom(to, history());
      if (heldBefore === undefined) {
        return;
      }
      const removal = { to, held: heldBefore };
      let current = history();
      const newer = gap.isOpen(current.messages, removal.held)
        ? newerAfter(current, removal)
        : undefined;
      if (newer !== undefined) {
        const left = { ...current, newer };
        if (request?.closesGap === true) {
          // The result can be from before the revert, and the server can have no message for the cursor.
          startRequest(left, true);
        } else {
          setHistory(left);
        }
        return;
      }
      if (request?.closesGap === true) {
        // The revert removed the gap.
        current = { ...current, state: stateAt(current) };
      } else if (request !== undefined && current.cursor === undefined) {
        request.removals = [...request.removals, removal];
        return;
      }
      gap.close();
      const next = historyAfter(current, removal);
      if (next.state !== 'loading') {
        // The cursor of a request that runs is no longer correct, so its result does not count.
        endRequest();
      }
      setHistory(next);
    },
    stop: () => {
      request = undefined;
    },
  };
}
