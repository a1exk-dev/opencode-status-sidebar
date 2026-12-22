import type { LoadedMessages } from './loaded-messages.ts';
import { createLoadedMessages } from './loaded-messages.ts';
import type { OpencodeFolders } from './opencode-folders.ts';
import { releaseAll } from './release-all.ts';
import type { ServerAnswers } from './server-answers.ts';
import { createServerFolders } from './server-folders.ts';
import type { StreamedText } from './streamed-text.ts';
import { countStreamedText } from './streamed-text.ts';
import type { TodoToolState } from './todo-tool.ts';
import { createTodoTool } from './todo-tool.ts';

// The data that the Plugin collects for all sessions, also while the Sidebar is hidden.
export type BackgroundData = {
  readonly streamed: Pick<StreamedText, 'length'>;
  readonly loaded: Omit<LoadedMessages, 'stop'>;
  readonly todoTool: Omit<ServerAnswers<TodoToolState>, 'stop'>;
  readonly serverFolders: Omit<ServerAnswers<OpencodeFolders>, 'stop'>;
};

// Collects the data until `stop`.
export function collectBackgroundData(
  host: Parameters<typeof createLoadedMessages>[0] & Parameters<typeof createTodoTool>[0],
): BackgroundData & { readonly stop: () => void } {
  const streamed = countStreamedText(host.data);
  const loaded = createLoadedMessages(host);
  const todoTool = createTodoTool(host);
  const serverFolders = createServerFolders(host);
  return {
    streamed,
    loaded,
    todoTool,
    serverFolders,
    stop: releaseAll([streamed.stop, loaded.stop, todoTool.stop, serverFolders.stop]),
  };
}
