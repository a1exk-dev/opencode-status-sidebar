import type { FailureReasons } from './failure-reasons.ts';
import { createFailureReasons } from './failure-reasons.ts';
import type { FolderAnswers } from './folder-answers.ts';
import type { LoadedMessages } from './loaded-messages.ts';
import { createLoadedMessages } from './loaded-messages.ts';
import type { McpConfigPaths } from './mcp-config.ts';
import { createMcpConfig } from './mcp-config.ts';
import type { OpencodeFolders } from './opencode-folders.ts';
import { releaseAll } from './release-all.ts';
import { createServerFolders } from './server-folders.ts';
import type { StreamedText } from './streamed-text.ts';
import { countStreamedText } from './streamed-text.ts';
import type { SubagentSessions } from './subagent-sessions.ts';
import { createSubagentSessions } from './subagent-sessions.ts';
import type { TodoToolState } from './todo-tool.ts';
import { createTodoTool } from './todo-tool.ts';
import type { ToolCounts } from './tool-counts.ts';
import { createToolCounts } from './tool-counts.ts';

// The data that the Plugin collects for all sessions, also while the Sidebar is hidden.
export type BackgroundData = {
  readonly streamed: Pick<StreamedText, 'length'>;
  readonly loaded: Omit<LoadedMessages, 'stop'>;
  readonly failureReasons: FailureReasons;
  // The IDs of the subagents that a revert hid in `Agents & shells`.
  readonly revertedSubagents: Set<string>;
  readonly subagentSessions: Omit<SubagentSessions, 'stop'>;
  readonly todoTool: Omit<FolderAnswers<TodoToolState>, 'stop'>;
  readonly serverFolders: Omit<FolderAnswers<OpencodeFolders>, 'stop'>;
  readonly mcpConfig: Omit<FolderAnswers<McpConfigPaths>, 'stop'>;
  readonly toolCounts: Omit<FolderAnswers<ToolCounts>, 'stop'>;
};

// Collects the data until `stop`.
export function collectBackgroundData(
  host: Parameters<typeof createLoadedMessages>[0] &
    Parameters<typeof createTodoTool>[0] &
    Parameters<typeof createMcpConfig>[0],
): BackgroundData & { readonly stop: () => void } {
  const streamed = countStreamedText(host.data);
  const loaded = createLoadedMessages(host);
  const subagentSessions = createSubagentSessions(host.data.session);
  const todoTool = createTodoTool(host);
  const serverFolders = createServerFolders(host);
  const mcpConfig = createMcpConfig(host);
  const toolCounts = createToolCounts(host);
  return {
    streamed,
    loaded,
    failureReasons: createFailureReasons(),
    revertedSubagents: new Set(),
    subagentSessions,
    todoTool,
    serverFolders,
    mcpConfig,
    toolCounts,
    stop: releaseAll([
      streamed.stop,
      loaded.stop,
      subagentSessions.stop,
      todoTool.stop,
      serverFolders.stop,
      mcpConfig.stop,
      toolCounts.stop,
    ]),
  };
}
