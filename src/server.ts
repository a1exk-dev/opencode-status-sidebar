import { homedir } from 'node:os';
import { Plugin } from '@opencode/plugin';
import type { OpencodeFolders } from './opencode-folders.ts';
import { opencodeFolders } from './opencode-folders.ts';
import { PLUGIN_ID, StatusRpc, TODO_TOOL } from './rpc.ts';

// A tool that opencode registered. A tool with no namespace is not a tool of an MCP server.
type ServerTool = {
  readonly id: string;
  readonly options?: { readonly namespace?: string | undefined } | undefined;
};

// The number of tools for each namespace.
type CountsByNamespace = Readonly<Record<string, number>>;

// The members of the server context that the Plugin uses. Plugin.Context is assignable to ServerHost, so a test can
// give a small fake.
export type ServerHost = {
  readonly tool: { readonly list: () => Promise<ReadonlyArray<ServerTool>> };
  readonly rpc: {
    readonly register: (
      definition: typeof StatusRpc,
      handlers: {
        readonly todowrite: () => Promise<{ readonly on: boolean }>;
        readonly folders: () => Promise<OpencodeFolders>;
        readonly toolCounts: () => Promise<{ readonly counts: CountsByNamespace }>;
      },
    ) => Promise<object>;
  };
};

function countByNamespace(tools: ReadonlyArray<ServerTool>): CountsByNamespace {
  const counts = new Map<string, number>();
  for (const { options } of tools) {
    const namespace = options?.namespace;
    if (namespace !== undefined) {
      counts.set(namespace, (counts.get(namespace) ?? 0) + 1);
    }
  }
  return Object.fromEntries(counts);
}

// opencode starts the server part one time for each location, and removes the RPC when it stops the server part.
export async function start({ tool, rpc }: ServerHost): Promise<void> {
  await rpc.register(StatusRpc, {
    // opencode builds the tool list again after a change of the config, so each call reads it.
    todowrite: async () => {
      const tools = await tool.list();
      return { on: tools.some(({ id }) => id === TODO_TOOL) };
    },
    folders: () => Promise.resolve(opencodeFolders(process.env, homedir())),
    toolCounts: async () => ({ counts: countByNamespace(await tool.list()) }),
  });
}

export default Plugin.define({
  id: PLUGIN_ID,
  setup: async (context) => {
    await start(context);
  },
});
