import { describe, expect, test } from 'vitest';
import plugin, { start } from '../src/server.ts';
import type { ServerHost } from '../src/server.ts';
import tuiPlugin from '../src/tui.tsx';

type Handlers = Parameters<ServerHost['rpc']['register']>[1];

// Starts the server part. The answer of its RPC comes from the tools that `tools` gives at the time of the call.
async function startServer(tools: () => ReadonlyArray<string>): Promise<Handlers['todowrite']> {
  const registered: Array<Handlers> = [];
  await start({
    tool: { list: () => Promise.resolve(tools().map((id) => ({ id, description: `Use ${id}` }))) },
    rpc: {
      register: (_definition, handlers) => {
        registered.push(handlers);
        return Promise.resolve({});
      },
    },
  });
  const [handlers] = registered;
  if (handlers === undefined || registered.length > 1) {
    throw new Error(`The server part registered ${registered.length} RPCs.`);
  }
  return handlers.todowrite;
}

describe('the server part', () => {
  test('answers yes for a tool list with todowrite, and sends no other data', async () => {
    const ask = await startServer(() => ['read', 'todowrite', 'edit']);
    expect(await ask()).toEqual({ on: true });
  });

  test('answers no for a tool list without todowrite', async () => {
    const ask = await startServer(() => ['read', 'acme_todowrite']);
    expect(await ask()).toEqual({ on: false });
  });

  test('reads the tool list again for each call', async () => {
    let tools = ['read'];
    const ask = await startServer(() => tools);
    expect(await ask()).toEqual({ on: false });
    tools = ['read', 'todowrite'];
    expect(await ask()).toEqual({ on: true });
  });

  // One entry `-<id>` in a config file must turn off the 2 parts.
  test('has the id of the TUI part', () => {
    expect(plugin.id).toBe(tuiPlugin.id);
    expect(plugin.id).toBe('a1exk-dev.opencode-status-sidebar');
  });
});
