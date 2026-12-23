import { homedir } from 'node:os';
import { createEffect, createMemo, createSignal, onCleanup, untrack } from 'solid-js';
import type { BackgroundData } from './background-data.ts';
import { deliveredMessages } from './delivered-messages.ts';
import type { FolderAnswers } from './folder-answers.ts';
import type { HistoryState } from './history/history.ts';
import type {
  Host,
  Location,
  LocationList,
  McpServer,
  Model,
  SessionMessage,
  Skill,
} from './host.ts';
import type { McpConfigPaths } from './mcp-config.ts';
import type { OpencodeFolders } from './opencode-folders.ts';
import { opencodeFolders } from './opencode-folders.ts';
import type { BackgroundShell } from './shells.ts';
import { readShells } from './shells.ts';
import type { Subagent } from './subagents.ts';
import { readSubagents } from './subagents.ts';
import type { TodoToolState } from './todo-tool.ts';
import type { ToolCounts } from './tool-counts.ts';

// Names a model. 2 providers can offer a model with the same `id`.
export type ModelRef = { readonly id: string; readonly providerID: string };

// The messages and the state of one session. Each member is a Solid accessor, except `loadOlderMessages`.
export type SessionWork = {
  // The messages that opencode holds, from old to new, with no prompt that waits. After a resume, these are only the
  // newest messages.
  readonly messages: () => ReadonlyArray<SessionMessage>;
  // The messages that the Plugin loaded or saw live and that are older than all of `messages`, from old to new. They arrive after the first draw.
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
};

// The work of a subagent. The Plugin loads the messages of a subagent only after a call of `follow`.
export type SubagentWork = SessionWork & {
  // Loads the newest page one time. Until the Solid owner ends, it also loads the messages that opencode dropped. `newestCall`
  // gives the time of the newest call that started or continued the subagent.
  readonly follow: (newestCall: () => number) => void;
};

// The members of the session data that need a request of the Plugin.
export type RequestedData =
  | 'olderMessages'
  | 'models'
  | 'todoTool'
  | 'skills'
  | 'mcpServers'
  | 'mcpConfigPaths'
  | 'toolCounts'
  | 'folders';

// The data of the current session for the Sidebar plugins. Each member is a Solid accessor, except `ask`, `loadOlderMessages`,
// `subagent`, and `askToolCounts`. A change of the session tab changes the values, so a Sidebar plugin stays the same.
export type SessionData = SessionWork & {
  readonly sessionID: () => string;
  // Asks for the data until the Solid owner ends, also after a change of the session tab. The Plugin sends no request for a
  // member of `RequestedData` that no Sidebar plugin asks for. 2 Sidebar plugins that ask for the same data share the requests.
  // `olderMessages` loads only the newest page. `loadOlderMessages` loads the next pages.
  readonly ask: (...data: ReadonlyArray<RequestedData>) => void;
  // Gives the work of a subagent by the ID of its session.
  readonly subagent: (sessionID: string) => SubagentWork;
  // The subagents that opencode has in the session family, of each level and in no sequence.
  readonly subagents: () => ReadonlyArray<Subagent>;
  // The background shells of the session and of its subagents, in no sequence.
  readonly shells: () => ReadonlyArray<BackgroundShell>;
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
  // The MCP servers of the session location. It is undefined until opencode loads the list, and after a failed request.
  readonly mcpServers: () => ReadonlyArray<McpServer> | undefined;
  // The path of the config document of each MCP server, by server name. It is undefined until opencode gives the config, and
  // after a failed request.
  readonly mcpConfigPaths: () => McpConfigPaths | undefined;
  // The number of tools in each namespace of the session location. It is undefined until the server part tells it, and after a
  // failed call.
  readonly toolCounts: () => ToolCounts | undefined;
  // Asks the server part again for the tool counts. The previous counts stay until the answer arrives.
  readonly askToolCounts: () => void;
  // The folders of the opencode server. Until the server part tells them, and when it does not answer, these are the folders
  // of the TUI process.
  readonly folders: () => OpencodeFolders;
};

type SessionSource = {
  readonly data: Pick<Host['data'], 'session' | 'job' | 'location'>;
  readonly ui: Pick<Host['ui'], 'model'>;
  readonly background: BackgroundData;
};

type CurrentSession = {
  readonly sessionID: () => string;
  // It is undefined when opencode does not have the session.
  readonly location: () => Location | undefined;
};

// Data with a request. `follow` sends the request that is necessary now. It runs in a Solid effect, which calls it again after
// each change.
type Requested<Value> = { readonly value: () => Value; readonly follow: () => void };

// Gives a function that keeps `follow` active until the Solid owner of each caller ended. More than one caller starts it 1 time.
// `follow` runs in the effect itself and not in a nested effect. The request for the session is thus before the requests of
// the Sidebar plugins for its subagents.
function createShared(follow: () => void): () => void {
  const [users, setUsers] = createSignal(0);
  const isUsed = createMemo(() => users() > 0);
  createEffect(() => {
    if (isUsed()) {
      follow();
    }
  });
  return () => {
    setUsers((count) => count + 1);
    onCleanup(() => setUsers((count) => count - 1));
  };
}

// Gives the list of the session location. opencode loads a list only for the locations that it uses, so the Plugin asks for a
// list that is not there. After a failed request, the list stays undefined.
function createLocationList<Item>(
  { list, sync }: LocationList<Item>,
  location: CurrentSession['location'],
): Requested<ReadonlyArray<Item> | undefined> {
  const listOf = (current: Location | undefined): ReadonlyArray<Item> | undefined =>
    current === undefined ? undefined : list(current);
  // This is the session location while it has no list.
  const missing = createMemo(() => {
    const current = location();
    return listOf(current) === undefined ? current : undefined;
  });
  return {
    value: () => listOf(location()),
    follow: () => {
      const current = missing();
      if (current !== undefined) {
        untrack(() => sync(current)).catch(() => undefined);
      }
    },
  };
}

// Gives the answer for the folder of the session location, and asks for it when the Plugin does not have it.
function createLocationAnswer<Value>(
  { load, value }: Pick<FolderAnswers<Value>, 'load' | 'value'>,
  location: CurrentSession['location'],
): Requested<Value | undefined> {
  return {
    value: () => {
      const current = location();
      return current && value(current.directory);
    },
    follow: () => {
      const current = location();
      if (current !== undefined) {
        load(current.directory);
      }
    },
  };
}

export function createSessionData(
  { data, ui, background }: SessionSource,
  { sessionID, location }: CurrentSession,
): SessionData {
  const { streamed, loaded } = background;
  const models = createLocationList(data.location.model, location);
  const skills = createLocationList(data.location.skill, location);
  const mcpServers = createLocationList(data.location.mcp.server, location);
  const ownFolders = opencodeFolders(process.env, homedir());
  const todoTool = createLocationAnswer(background.todoTool, location);
  const serverFolders = createLocationAnswer(background.serverFolders, location);
  const mcpConfigPaths = createLocationAnswer(background.mcpConfig, location);
  const toolCounts = createLocationAnswer(background.toolCounts, location);
  const requests: Readonly<Record<RequestedData, () => void>> = {
    olderMessages: createShared(() => {
      const id = sessionID();
      untrack(() => loaded.follow(id, { whenDropped: 'wait' }));
    }),
    models: createShared(models.follow),
    todoTool: createShared(todoTool.follow),
    skills: createShared(skills.follow),
    mcpServers: createShared(mcpServers.follow),
    mcpConfigPaths: createShared(mcpConfigPaths.follow),
    toolCounts: createShared(toolCounts.follow),
    folders: createShared(serverFolders.follow),
  };
  const workOf = (id: () => string): SessionWork => ({
    messages: () => deliveredMessages(data.session, id()),
    olderMessages: () => loaded.list(id()),
    historyState: () => loaded.state(id()),
    loadOlderMessages: () => loaded.loadMore(id()),
    revertedFrom: () => data.session.get(id())?.revert?.messageID,
    running: () => data.session.status(id()) === 'running',
  });
  const messagesOf = (id: string): ReadonlyArray<SessionMessage> => {
    const work = workOf(() => id);
    return [...work.olderMessages(), ...work.messages()];
  };
  const current = workOf(sessionID);
  return {
    ...current,
    sessionID,
    ask: (...names) => {
      for (const name of names) {
        requests[name]();
      }
    },
    olderMessages: createMemo(current.olderMessages),
    subagent: (id) => ({
      ...workOf(() => id),
      follow: (newestCall) => loaded.follow(id, { whenDropped: 'load', newestCall }),
    }),
    subagents: () =>
      readSubagents(
        data.session,
        {
          messages: messagesOf,
          failureReason: (id, run) => background.failureReasons.find(id, run, messagesOf(id)),
        },
        sessionID(),
      ),
    shells: () => readShells(data, sessionID()),
    streamedLength: (messageID) => streamed.length(sessionID(), messageID),
    models: () => models.value() ?? [],
    selectedModel: () => {
      const selected = ui.model.current();
      // `modelID` of the prompt holds the `id` of the model list, not its `modelID`.
      return selected && { id: selected.modelID, providerID: selected.providerID };
    },
    todoTool: () => todoTool.value() ?? 'unknown',
    directory: () => location()?.directory,
    skills: skills.value,
    mcpServers: mcpServers.value,
    mcpConfigPaths: mcpConfigPaths.value,
    toolCounts: toolCounts.value,
    // While a Sidebar plugin asks for `toolCounts`, the effect of `createShared` then loads the answer.
    askToolCounts: background.toolCounts.expire,
    folders: () => serverFolders.value() ?? ownFolders,
  };
}
