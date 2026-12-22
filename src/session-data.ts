import { homedir } from 'node:os';
import { createEffect, createMemo, on } from 'solid-js';
import type { BackgroundData } from './background-data.ts';
import { deliveredMessages } from './delivered-messages.ts';
import type { Host, Location, LocationList, Model, SessionMessage, Skill } from './host.ts';
import type { HistoryState } from './loaded-messages.ts';
import { olderThanHeld } from './loaded-messages.ts';
import type { OpencodeFolders } from './opencode-folders.ts';
import { opencodeFolders } from './opencode-folders.ts';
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
  // The session folder. It is undefined when opencode does not have the session.
  readonly directory: () => string | undefined;
  // The skills that opencode offers in the session location. It is undefined until opencode loads the list, and after a failed
  // request.
  readonly skills: () => ReadonlyArray<Skill> | undefined;
  // The folders of the opencode server. Until the server part tells them, and when it does not answer, these are the folders
  // of the TUI process.
  readonly folders: () => OpencodeFolders;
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

// Gives the list of the session location. opencode loads a list only for the locations that it uses, so the Plugin asks for a
// list that is not there. After a failed request, the list stays undefined.
function createLocationList<Item>(
  { list, sync }: LocationList<Item>,
  location: CurrentSession['location'],
): () => ReadonlyArray<Item> | undefined {
  const listOf = (current: Location | undefined): ReadonlyArray<Item> | undefined =>
    current === undefined ? undefined : list(current);
  // This is the session location while it has no list.
  const missing = createMemo(() => {
    const current = location();
    return listOf(current) === undefined ? current : undefined;
  });
  createEffect(
    on(missing, (current) => {
      if (current !== undefined) {
        sync(current).catch(() => undefined);
      }
    }),
  );
  return () => listOf(location());
}

export function createSessionData(
  { data, ui, background: { streamed, loaded, todoTool, serverFolders } }: SessionSource,
  { sessionID, location }: CurrentSession,
): SessionData {
  const models = createLocationList(data.location.model, location);
  const skills = createLocationList(data.location.skill, location);
  const ownFolders = opencodeFolders(process.env, homedir());
  createEffect(on(sessionID, loaded.load));
  createEffect(() => {
    const current = location();
    if (current !== undefined) {
      todoTool.load(current.directory);
      serverFolders.load(current.directory);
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
    models: () => models() ?? [],
    selectedModel: () => {
      const selected = ui.model.current();
      // `modelID` of the prompt holds the `id` of the model list, not its `modelID`.
      return selected && { id: selected.modelID, providerID: selected.providerID };
    },
    todoTool: () => {
      const current = location();
      return (current && todoTool.value(current.directory)) ?? 'unknown';
    },
    directory: () => location()?.directory,
    skills,
    folders: () => {
      const current = location();
      return (current && serverFolders.value(current.directory)) ?? ownFolders;
    },
  };
}
