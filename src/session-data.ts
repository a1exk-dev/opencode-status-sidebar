import { createEffect, createMemo, on } from 'solid-js';
import type { BackgroundData } from './background-data.ts';
import { deliveredMessages } from './delivered-messages.ts';
import type { Host, Location, Model, SessionMessage } from './host.ts';
import type { HistoryState } from './loaded-messages.ts';
import { olderThanHeld } from './loaded-messages.ts';
import type { TodoToolState } from './todo-tool.ts';

// Names a model. 2 providers can offer a model with the same `id`.
export type ModelRef = { readonly id: string; readonly providerID: string };

// The data of the current session for the Sidebar plugins. Each member is a Solid accessor. A change of the session tab
// changes the values, so a Sidebar plugin stays the same.
export type SessionData = {
  readonly sessionID: () => string;
  // The messages that opencode holds, from old to new, with no prompt that waits. After a resume, these are only the
  // newest messages.
  readonly messages: () => ReadonlyArray<SessionMessage>;
  // The loaded messages that are older than all of `messages`, from old to new. They arrive after the first draw.
  readonly olderMessages: () => ReadonlyArray<SessionMessage>;
  // Tells if the server can have more messages than `olderMessages` and `messages`. A complete history and a failed request
  // are 2 different states.
  readonly historyState: () => HistoryState;
  // Loads the next older page into `olderMessages`. It does nothing when `historyState` is not `partial`, so more than one
  // Sidebar plugin can call it.
  readonly loadOlderMessages: () => void;
  // The id of the first reverted message. It is undefined when no revert is active.
  readonly revertedFrom: () => string | undefined;
  // True while opencode works in the session, also between 2 replies. It is false while opencode does not know the status.
  readonly running: () => boolean;
  // The length of the text and the reasoning that a reply streamed. New text does not notify the reader, because the
  // text can arrive many times each second. The reader thus reads the length again at its own rate.
  readonly streamedLength: (messageID: string) => number;
  // The models that opencode offers in the session location. The list is empty until opencode loads it.
  readonly models: () => ReadonlyArray<Model>;
  // The model that the prompt has selected.
  readonly selectedModel: () => ModelRef | undefined;
  // The state of the `todowrite` tool in the session location.
  readonly todoTool: () => TodoToolState;
};

type SessionSource = {
  readonly data: Pick<Host['data'], 'session' | 'location'>;
  readonly ui: Pick<Host['ui'], 'model'>;
  readonly background: BackgroundData;
};

type CurrentSession = {
  readonly sessionID: () => string;
  // It is undefined when opencode does not have the session.
  readonly location: () => Location | undefined;
};

export function createSessionData(
  { data, ui, background: { streamed, loaded, todoTool } }: SessionSource,
  { sessionID, location }: CurrentSession,
): SessionData {
  const modelList = data.location.model;
  // opencode loads the list only for the locations that it uses. This is the session location while it has no list.
  const locationWithNoList = createMemo(() => {
    const current = location();
    return current !== undefined && modelList.list(current) === undefined ? current : undefined;
  });
  createEffect(
    on(locationWithNoList, (missing) => {
      if (missing !== undefined) {
        // After a failed request, the list stays empty.
        modelList.sync(missing).catch(() => undefined);
      }
    }),
  );
  createEffect(on(sessionID, loaded.load));
  createEffect(() => {
    const current = location();
    if (current !== undefined) {
      todoTool.load(current.directory);
    }
  });
  const messages = (): ReadonlyArray<SessionMessage> =>
    deliveredMessages(data.session, sessionID());
  const olderMessages = createMemo(() => olderThanHeld(loaded.list(sessionID()), messages()));
  return {
    sessionID,
    messages,
    olderMessages,
    historyState: () => loaded.state(sessionID()),
    loadOlderMessages: () => loaded.loadMore(sessionID()),
    revertedFrom: () => data.session.get(sessionID())?.revert?.messageID,
    running: () => data.session.status(sessionID()) === 'running',
    streamedLength: (messageID) => streamed.length(sessionID(), messageID),
    models: () => {
      const current = location();
      return (current === undefined ? undefined : modelList.list(current)) ?? [];
    },
    selectedModel: () => {
      const selected = ui.model.current();
      // `modelID` of the prompt holds the `id` of the model list, not its `modelID`.
      return selected && { id: selected.modelID, providerID: selected.providerID };
    },
    todoTool: () => {
      const current = location();
      return current === undefined ? 'unknown' : todoTool.state(current.directory);
    },
  };
}
