import type { LoadedMessages } from './loaded-messages.ts';
import { createLoadedMessages } from './loaded-messages.ts';
import { releaseAll } from './release-all.ts';
import type { StreamedText } from './streamed-text.ts';
import { countStreamedText } from './streamed-text.ts';
import type { TodoTool } from './todo-tool.ts';
import { createTodoTool } from './todo-tool.ts';

// The data that the Plugin collects for all sessions, also while the Sidebar is hidden.
export type BackgroundData = {
  readonly streamed: Pick<StreamedText, 'length'>;
  readonly loaded: Omit<LoadedMessages, 'stop'>;
  readonly todoTool: Omit<TodoTool, 'stop'>;
};

// Collects the data until `stop`.
export function collectBackgroundData(
  host: Parameters<typeof createLoadedMessages>[0] & Parameters<typeof createTodoTool>[0],
): BackgroundData & { readonly stop: () => void } {
  const streamed = countStreamedText(host.data);
  const loaded = createLoadedMessages(host);
  const todoTool = createTodoTool(host);
  return {
    streamed,
    loaded,
    todoTool,
    stop: releaseAll([streamed.stop, loaded.stop, todoTool.stop]),
  };
}
