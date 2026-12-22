import type { FolderAnswers } from './folder-answers.ts';
import { createFolderAnswers } from './folder-answers.ts';
import type { ConfigEntry, Host } from './host.ts';

// The path of the config document that gives each MCP server, by server name. The path is undefined when the document has no
// path.
export type McpConfigPaths = ReadonlyMap<string, string | undefined>;

// Like opencode, the last document with a server name applies. The documents can hold secrets, so the result has only the
// names and the paths.
const readPaths = (entries: ReadonlyArray<ConfigEntry>): McpConfigPaths =>
  new Map(
    entries.flatMap(({ path, info }) =>
      Object.keys(info?.mcp?.servers ?? {}).map((name) => [name, path] as const),
    ),
  );

// The config documents of the MCP servers, by the folder of the location.
export const createMcpConfig = ({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'config'>;
  readonly data: Pick<Host['data'], 'on'>;
}): FolderAnswers<McpConfigPaths> =>
  createFolderAnswers({
    data,
    changeEvents: ['config.updated'],
    ask: (directory) => client.config.get({ location: { directory } }),
    read: readPaths,
  });
