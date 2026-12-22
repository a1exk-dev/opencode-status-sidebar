import { createSignal } from 'solid-js';
import type { Host, SessionMessage } from './host.ts';

type Messages = ReadonlyArray<SessionMessage>;

// The messages that the Plugin loads from the server. After a resume, opencode holds only the newest messages.
export type LoadedMessages = {
  // Asks for the newest messages of a session. Only the first call for a session sends a request.
  readonly load: (sessionID: string) => void;
  // The loaded messages of a session, from old to new. A Solid reader gets them when they arrive. The list is empty
  // before the result arrives and after a failed request.
  readonly list: (sessionID: string) => Messages;
  readonly stop: () => void;
};

// The maximum of the server for 1 request.
const LIMIT = 200;
const NO_MESSAGES: Messages = [];

// The part of `messages` that stays after opencode removed the message `to` and all messages after it.
function beforeRemoved(messages: Messages, to: string): Messages {
  const end = messages.findIndex(({ id }) => id === to);
  if (end !== -1) {
    return messages.slice(0, end);
  }
  // The ids of opencode increase with the time. `to` can thus be older or newer than all of `messages`.
  const oldest = messages[0];
  return oldest !== undefined && to < oldest.id ? NO_MESSAGES : messages;
}

// Keeps the messages of all sessions, so a return to a session tab sends no second request. Until `stop`, a completed
// revert removes its messages, also in a session that is not on the screen.
export function createLoadedMessages({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'message'>;
  readonly data: Pick<Host['data'], 'on'>;
}): LoadedMessages {
  const [loaded, setLoaded] = createSignal<ReadonlyMap<string, Messages>>(new Map());
  const requested = new Set<string>();
  // The first removed message of each completed revert during a request, by session. The result can be from before the
  // revert.
  const removed = new Map<string, ReadonlyArray<string>>();
  const request = async (sessionID: string): Promise<void> => {
    // There is no filter for the message type, because the user messages separate the turns.
    const page = await client.message.list({ sessionID, limit: LIMIT, order: 'desc' });
    const messages = (removed.get(sessionID) ?? []).reduce(beforeRemoved, page.data.toReversed());
    removed.delete(sessionID);
    setLoaded((all) => new Map(all).set(sessionID, messages));
  };
  const stop = data.on('session.revert.committed', (event) => {
    if (event.type !== 'session.revert.committed') {
      return;
    }
    const { sessionID, to } = event.data;
    const messages = loaded().get(sessionID);
    if (messages !== undefined) {
      setLoaded((all) => new Map(all).set(sessionID, beforeRemoved(messages, to)));
    } else if (requested.has(sessionID)) {
      removed.set(sessionID, [...(removed.get(sessionID) ?? []), to]);
    }
  });
  return {
    load: (sessionID) => {
      if (!requested.has(sessionID)) {
        requested.add(sessionID);
        // After a failed request, the messages that opencode holds are sufficient.
        request(sessionID).catch(() => undefined);
      }
    },
    list: (sessionID) => loaded().get(sessionID) ?? NO_MESSAGES,
    stop,
  };
}

// The part of `loaded` that is older than the oldest message of `held`. The 2 lists go from old to new.
export function olderThanHeld(loaded: Messages, held: Messages): Messages {
  const oldest = held[0];
  if (oldest === undefined) {
    return loaded;
  }
  const end = loaded.findIndex(({ id }) => id === oldest.id);
  if (end !== -1) {
    return loaded.slice(0, end);
  }
  // opencode loads more messages when the user scrolls up. `held` can then start before `loaded`.
  const heldIDs = new Set(held.map(({ id }) => id));
  return loaded.some(({ id }) => heldIDs.has(id)) ? NO_MESSAGES : loaded;
}
