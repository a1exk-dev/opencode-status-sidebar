import { createSignal } from 'solid-js';
import { deliveredMessages } from './delivered-messages.ts';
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

// A completed revert: `to` is the first message that opencode removed.
type Removal = { readonly to: string; readonly held: Messages };

// The maximum of the server for 1 request.
const LIMIT = 200;
const NO_MESSAGES: Messages = [];

// The part of `loaded` that stays after opencode removed the message `to` and all messages after it. `held` has the messages
// that opencode held before the removal. The ids of opencode do not always increase with the time, so only the position
// of `to` tells which messages are older. When `to` is in neither list, it is older than all of them.
function beforeRemoved(loaded: Messages, { to, held }: Removal): Messages {
  const known = [...olderThanHeld(loaded, held), ...held];
  const end = known.findIndex(({ id }) => id === to);
  return end === -1 ? NO_MESSAGES : known.slice(0, end);
}

// Keeps the messages of all sessions, so a return to a session tab sends no second request. Until `stop`, a completed
// revert removes its messages, also in a session that is not on the screen.
export function createLoadedMessages({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'message'>;
  readonly data: Pick<Host['data'], 'on' | 'session'>;
}): LoadedMessages {
  const [loaded, setLoaded] = createSignal<ReadonlyMap<string, Messages>>(new Map());
  const requested = new Set<string>();
  // The completed reverts during each request, by session. The result can be from before the revert.
  const removals = new Map<string, ReadonlyArray<Removal>>();
  // The messages that opencode held at the last start of a revert, by session. A session with a failed request has no entry,
  // because it has no loaded messages. opencode can remove the messages before it
  // tells the Plugin that the revert is complete.
  const heldBefore = new Map<string, Messages>();
  const noteHeld = (sessionID: string): void => {
    // opencode changes the same list, so the Plugin keeps a copy.
    heldBefore.set(sessionID, [...deliveredMessages(data.session, sessionID)]);
  };
  const request = async (sessionID: string): Promise<void> => {
    // There is no filter for the message type, because the user messages separate the turns.
    const page = await client.message.list({ sessionID, limit: LIMIT, order: 'desc' });
    const messages = (removals.get(sessionID) ?? []).reduce(beforeRemoved, page.data.toReversed());
    // A revert can be active from before the start of the Plugin.
    noteHeld(sessionID);
    setLoaded((all) => new Map(all).set(sessionID, messages));
  };
  const releases = [
    data.on('session.revert.staged', (event) => {
      if (event.type === 'session.revert.staged' && heldBefore.has(event.data.sessionID)) {
        noteHeld(event.data.sessionID);
      }
    }),
    data.on('session.revert.committed', (event) => {
      if (event.type !== 'session.revert.committed') {
        return;
      }
      const { sessionID, to } = event.data;
      const held = heldBefore.get(sessionID);
      if (held === undefined) {
        return;
      }
      const removal = { to, held };
      const messages = loaded().get(sessionID);
      const waiting = removals.get(sessionID);
      if (messages !== undefined) {
        setLoaded((all) => new Map(all).set(sessionID, beforeRemoved(messages, removal)));
      } else if (waiting !== undefined) {
        removals.set(sessionID, [...waiting, removal]);
      }
    }),
  ];
  return {
    load: (sessionID) => {
      if (!requested.has(sessionID)) {
        requested.add(sessionID);
        removals.set(sessionID, []);
        noteHeld(sessionID);
        request(sessionID)
          // After a failed request, the messages that opencode holds are sufficient.
          .catch(() => heldBefore.delete(sessionID))
          .finally(() => removals.delete(sessionID));
      }
    },
    list: (sessionID) => loaded().get(sessionID) ?? NO_MESSAGES,
    stop: () => {
      for (const release of releases) {
        release();
      }
    },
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
