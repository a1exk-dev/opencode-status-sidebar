import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import plugin, { start } from '../src/server.ts';
import type { ServerHost } from '../src/server.ts';
import tuiPlugin from '../src/tui.tsx';

type Handlers = Parameters<ServerHost['rpc']['register']>[1];

// Starts the server part and gives the methods of its RPC. The answer of `todowrite` comes from the tools that `tools` gives at
// the time of the call.
async function startServer(tools: () => ReadonlyArray<string> = () => []): Promise<Handlers> {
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
  return handlers;
}

describe('the server part', () => {
  test('answers yes for a tool list with todowrite, and sends no other data', async () => {
    const { todowrite } = await startServer(() => ['read', 'todowrite', 'edit']);
    expect(await todowrite()).toEqual({ on: true });
  });

  test('answers no for a tool list without todowrite', async () => {
    const { todowrite } = await startServer(() => ['read', 'acme_todowrite']);
    expect(await todowrite()).toEqual({ on: false });
  });

  test('reads the tool list again for each call', async () => {
    let tools = ['read'];
    const { todowrite } = await startServer(() => tools);
    expect(await todowrite()).toEqual({ on: false });
    tools = ['read', 'todowrite'];
    expect(await todowrite()).toEqual({ on: true });
  });

  // One entry `-<id>` in a config file must turn off the 2 parts.
  test('has the id of the TUI part', () => {
    expect(plugin.id).toBe(tuiPlugin.id);
    expect(plugin.id).toBe('a1exk-dev.opencode-status-sidebar');
  });
});

describe('the folders of the server', () => {
  beforeEach(() => {
    vi.stubEnv('HOME', '/home/al');
    vi.stubEnv('OPENCODE_CONFIG_DIR', undefined);
    vi.stubEnv('XDG_CONFIG_HOME', undefined);
    vi.stubEnv('XDG_CACHE_HOME', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const DEFAULTS = {
    home: '/home/al',
    config: '/home/al/.config/opencode',
    cache: '/home/al/.cache/opencode',
  };

  test.each<[string, Readonly<Record<string, string>>, typeof DEFAULTS]>([
    ['no variable', {}, DEFAULTS],
    [
      'XDG_CONFIG_HOME',
      { XDG_CONFIG_HOME: '/etc/al' },
      { ...DEFAULTS, config: '/etc/al/opencode' },
    ],
    ['XDG_CACHE_HOME', { XDG_CACHE_HOME: '/var/al' }, { ...DEFAULTS, cache: '/var/al/opencode' }],
    ['OPENCODE_CONFIG_DIR', { OPENCODE_CONFIG_DIR: '/opt/oc' }, { ...DEFAULTS, config: '/opt/oc' }],
    [
      'OPENCODE_CONFIG_DIR and XDG_CONFIG_HOME together',
      { OPENCODE_CONFIG_DIR: '/opt/oc', XDG_CONFIG_HOME: '/etc/al' },
      { ...DEFAULTS, config: '/opt/oc' },
    ],
  ])(
    'come from an environment with %s, and nothing else is in the answer',
    async (_case, variables, expected) => {
      for (const [name, value] of Object.entries(variables)) {
        vi.stubEnv(name, value);
      }
      const { folders } = await startServer();
      expect(await folders()).toEqual(expected);
    },
  );
});
