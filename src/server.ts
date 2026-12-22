import { homedir } from 'node:os';
import { Plugin } from '@opencode/plugin';
import type { OpencodeFolders } from './opencode-folders.ts';
import { opencodeFolders } from './opencode-folders.ts';
import { PLUGIN_ID, StatusRpc, TODO_TOOL } from './rpc.ts';

// The members of the server context that the Plugin uses. Plugin.Context is assignable to ServerHost, so a test can
// give a small fake.
export type ServerHost = {
  readonly tool: { readonly list: () => Promise<ReadonlyArray<{ readonly id: string }>> };
  readonly rpc: {
    readonly register: (
      definition: typeof StatusRpc,
      handlers: {
        readonly todowrite: () => Promise<{ readonly on: boolean }>;
        readonly folders: () => Promise<OpencodeFolders>;
      },
    ) => Promise<object>;
  };
};

// opencode starts the server part one time for each location, and removes the RPC when it stops the server part.
export async function start({ tool, rpc }: ServerHost): Promise<void> {
  await rpc.register(StatusRpc, {
    // opencode builds the tool list again after a change of the config, so each call reads it.
    todowrite: async () => {
      const tools = await tool.list();
      return { on: tools.some(({ id }) => id === TODO_TOOL) };
    },
    folders: () => Promise.resolve(opencodeFolders(process.env, homedir())),
  });
}

export default Plugin.define({
  id: PLUGIN_ID,
  setup: async (context) => {
    await start(context);
  },
});
