import { Plugin } from '@opencode/plugin';
import { StatusRpc } from './rpc.ts';

// The id of the TUI part is the same, so one entry `-<id>` in a config file turns off the 2 parts.
const PLUGIN_ID = 'a1exk-dev.opencode-status-sidebar';

// The members of the server context that the Plugin uses. Plugin.Context is assignable to ServerHost, so a test can
// give a small fake.
export type ServerHost = {
  readonly tool: { readonly list: () => Promise<ReadonlyArray<{ readonly id: string }>> };
  readonly rpc: {
    readonly register: (
      definition: typeof StatusRpc,
      handlers: { readonly todowrite: () => Promise<{ readonly on: boolean }> },
    ) => Promise<object>;
  };
};

// opencode starts the server part one time for each location, and removes the RPC when it stops the server part.
export async function start({ tool, rpc }: ServerHost): Promise<void> {
  await rpc.register(StatusRpc, {
    // opencode builds the tool list again after a change of the config, so each call reads it.
    todowrite: async () => {
      const tools = await tool.list();
      return { on: tools.some(({ id }) => id === 'todowrite') };
    },
  });
}

export default Plugin.define({
  id: PLUGIN_ID,
  setup: async (context) => {
    await start(context);
  },
});
