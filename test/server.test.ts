import { describe, expect, test, vi } from 'vitest';
import plugin, { start } from '../src/server.ts';
import type { ServerHost } from '../src/server.ts';
import tuiPlugin from '../src/tui.tsx';
import { stubOpencodeEnv } from './opencode-env.ts';

type Handlers = Parameters<ServerHost['rpc']['register']>[1];

// A tool of the server. Only some tools have a namespace.
type FakeTool = { readonly id: string; readonly options?: { readonly namespace?: string } };

// Starts the server part and gives the methods of its RPC. The answers about the tools come from the tools that `tools` gives at
// the time of the call.
async function startServer(
  tools: () => ReadonlyArray<string | FakeTool> = () => [],
): Promise<Handlers> {
  const registered: Array<Handlers> = [];
  await start({
    tool: {
      list: () =>
        Promise.resolve(
          tools().map((tool) => ({
            ...(typeof tool === 'string' ? { id: tool } : tool),
            description: 'Use this tool',
          })),
        ),
    },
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

const toolIn = (namespace: string, name: string): FakeTool => ({
  id: `${namespace}_${name}`,
  options: { namespace },
});

describe('the tool counts of the server', () => {
  test('give the number of tools for each namespace, and no other data', async () => {
    const { toolCounts } = await startServer(() => [
      toolIn('github', 'search'),
      'read',
      toolIn('my_docs', 'open'),
      { id: 'edit', options: {} },
      toolIn('github', 'get'),
    ]);
    expect(await toolCounts()).toEqual({ counts: { github: 2, my_docs: 1 } });
  });

  test('are empty for no tool', async () => {
    const { toolCounts } = await startServer();
    expect(await toolCounts()).toEqual({ counts: {} });
  });

  test('come from the tool list at the time of the call', async () => {
    let tools = [toolIn('github', 'search')];
    const { toolCounts } = await startServer(() => tools);
    expect(await toolCounts()).toEqual({ counts: { github: 1 } });
    tools = [...tools, toolIn('github', 'get'), toolIn('linear', 'list')];
    expect(await toolCounts()).toEqual({ counts: { github: 2, linear: 1 } });
  });
});

describe('the folders of the server', () => {
  stubOpencodeEnv();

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
