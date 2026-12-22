import { homedir } from 'node:os';
import { createEffect, createMemo, on } from 'solid-js';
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
import type { OutputDialogs } from './shell-output/output-dialogs.tsx';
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

// The data of the current session for the Sidebar plugins. Each member is a Solid accessor, except `loadOlderMessages`,
// `subagent`, `loadSubagent`, `openSession`, `openOutput`, and `askToolCounts`. A change of the session tab changes the values, so a Sidebar plugin stays the same.
export type SessionData = SessionWork & {
  readonly sessionID: () => string;
  // Gives the work of a subagent by the ID of its session.
  readonly subagent: (sessionID: string) => SubagentWork;
  // The subagents that opencode has in the session tree, of each level and in no sequence.
  readonly subagents: () => ReadonlyArray<Subagent>;
  // Asks opencode one time for the session of a subagent that is not in `subagents`. It does nothing when opencode has it.
  readonly loadSubagent: (sessionID: string) => void;
  // The background shells of the session and of its subagents, in no sequence.
  readonly shells: () => ReadonlyArray<BackgroundShell>;
  // Shows a different session on the screen.
  readonly openSession: (sessionID: string) => void;
  // Shows the live output of a background shell in a dialog.
  readonly openOutput: (shell: BackgroundShell) => void;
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
  readonly ui: Pick<Host['ui'], 'model' | 'router'>;
  readonly background: BackgroundData;
  readonly dialogs: Pick<OutputDialogs, 'open'>;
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

// Gives the answer for the folder of the session location, and asks for it when the Plugin does not have it.
function createLocationAnswer<Value>(
  { load, value }: Pick<FolderAnswers<Value>, 'load' | 'value'>,
  location: CurrentSession['location'],
): () => Value | undefined {
  createEffect(() => {
    const current = location();
    if (current !== undefined) {
      load(current.directory);
    }
  });
  return () => {
    const current = location();
    return current && value(current.directory);
  };
}

export function createSessionData(
  { data, ui, background, dialogs }: SessionSource,
  { sessionID, location }: CurrentSession,
): SessionData {
  const { streamed, loaded } = background;
  const models = createLocationList(data.location.model, location);
  const skills = createLocationList(data.location.skill, location);
  const mcpServers = createLocationList(data.location.mcp.server, location);
  const ownFolders = opencodeFolders(process.env, homedir());
  createEffect(on(sessionID, (id) => loaded.follow(id, { whenDropped: 'wait' })));
  const todoTool = createLocationAnswer(background.todoTool, location);
  const serverFolders = createLocationAnswer(background.serverFolders, location);
  const mcpConfigPaths = createLocationAnswer(background.mcpConfig, location);
  const toolCounts = createLocationAnswer(background.toolCounts, location);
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
    loadSubagent: background.subagentSessions.load,
    shells: () => readShells(data, sessionID()),
    openSession: (id) => {
      ui.router.navigate({ type: 'session', sessionID: id });
    },
    openOutput: (shell) => {
      // The shell runs in the folder of its owner. opencode can be without the session of a subagent for a short time.
      const folder = data.session.get(shell.ownerID)?.location ?? location();
      if (folder !== undefined) {
        dialogs.open(shell, folder.directory);
      }
    },
    streamedLength: (messageID) => streamed.length(sessionID(), messageID),
    models: () => models() ?? [],
    selectedModel: () => {
      const selected = ui.model.current();
      // `modelID` of the prompt holds the `id` of the model list, not its `modelID`.
      return selected && { id: selected.modelID, providerID: selected.providerID };
    },
    todoTool: () => todoTool() ?? 'unknown',
    directory: () => location()?.directory,
    skills,
    mcpServers,
    mcpConfigPaths,
    toolCounts,
    // The effect of `createLocationAnswer` then loads the answer for the session location.
    askToolCounts: background.toolCounts.expire,
    folders: () => serverFolders() ?? ownFolders,
  };
}
