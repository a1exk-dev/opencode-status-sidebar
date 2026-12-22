import { describe, expect, test } from 'vitest';
import type { McpServer, ToolCall } from '../src/host.ts';
import { CONNECTED, FIRST } from './glyphs.ts';
import { executeCall, ownCall, row } from './mcp-calls.ts';
import { callReply } from './messages.ts';
import { NO_CALLS, openMcp, serverRow, servers } from './open-mcp.tsx';

// Draws the calls of 1 reply in a session that runs, and gives the rows above the row of the servers that are not used.
async function rowsOf(
  list: ReadonlyArray<McpServer>,
  ...calls: ReadonlyArray<ToolCall>
): Promise<ReadonlyArray<string>> {
  const screen = await openMcp({
    messages: () => [callReply('msg_1', ...calls)],
    statuses: () => ({ ses_1: 'running' }),
    list: () => list,
  });
  const rows = await screen.frame();
  screen.destroy();
  const end = rows.indexOf('', 2);
  return rows.slice(2, end === -1 ? undefined : end);
}

describe('the server of a call', () => {
  test('counts the rows in execute and the calls of their own together', async () => {
    expect(
      await rowsOf(
        servers('github', 'linear'),
        executeCall([row('github.search'), row('github.get_file'), row('linear.read')]),
        ownCall('github_search'),
      ),
    ).toEqual([serverRow(CONNECTED, 'github', '×3'), serverRow(CONNECTED, 'linear', '×1')]);
  });

  test('matches a server name with a space', async () => {
    expect(
      await rowsOf(
        servers('my docs server'),
        executeCall([row('my_docs_server.read')]),
        ownCall('my_docs_server_read'),
      ),
    ).toEqual([serverRow(CONNECTED, 'my docs server', '×2')]);
  });

  test.each([
    ['the shorter namespace first', ['docs', 'docs_api']],
    ['the longer namespace first', ['docs_api', 'docs']],
  ])('takes the longest namespace for a call of its own, with %s', async (_case, names) => {
    expect(
      await rowsOf(
        servers(...names),
        ownCall('docs_api_read'),
        ownCall('docs_api_write'),
        ownCall('docs_read'),
      ),
    ).toEqual([serverRow(CONNECTED, 'docs', '×1'), serverRow(CONNECTED, 'docs_api', '×2')]);
  });

  test('counts for the first of 2 servers with the same namespace', async () => {
    expect(
      await rowsOf(
        servers('my docs', 'my.docs'),
        executeCall([row('my_docs.read')]),
        ownCall('my_docs_read'),
      ),
    ).toEqual([serverRow(CONNECTED, 'my docs', '×2')]);
  });
});

describe('a call that does not count', () => {
  test.each<[string, ToolCall]>([
    ['a streaming execute call', executeCall([row('github.search')], 'streaming')],
    ['a streaming call of its own', ownCall('github_search', 'streaming')],
    [
      'rows with an incorrect value',
      executeCall([null, 'github.search', {}, { tool: null }, { tool: 7 }, { tool: '' }]),
    ],
    ['a row with no dot', executeCall([row('github')])],
    ['a row with no tool name', executeCall([row('github.')])],
    ['a row of a namespace with no server', executeCall([row('browser.open')])],
    ['a built-in tool', ownCall('read')],
    ['a tool whose name starts with the server name', ownCall('github-search')],
    [
      'an execute call with incorrect metadata',
      { ...executeCall([]), state: { status: 'completed', input: {}, metadata: { toolCalls: 7 } } },
    ],
  ])('is %s', async (_case, call) => {
    expect(await rowsOf(servers('github'), call)).toEqual([NO_CALLS]);
  });
});

describe('the state of a call', () => {
  test.each<[string, string, ToolCall]>([
    ['a running row', FIRST, executeCall([row('github.search', 'running')], 'running')],
    ['a completed row', CONNECTED, executeCall([row('github.search')], 'running')],
    ['a failed row', CONNECTED, executeCall([row('github.search', 'error')])],
    ['an interrupted row', CONNECTED, executeCall([row('github.search', 'interrupted')])],
    ['a row with an unknown status', CONNECTED, executeCall([row('github.search', 'new')])],
    ['a row with no status', CONNECTED, executeCall([{ tool: 'github.search' }])],
    [
      'a running row of a completed execute call',
      CONNECTED,
      executeCall([row('github.search', 'running')]),
    ],
    [
      'a running row of a failed execute call',
      CONNECTED,
      executeCall([row('github.search', 'running')], 'error'),
    ],
    ['a running call of its own', FIRST, ownCall('github_search', 'running')],
    ['a completed call of its own', CONNECTED, ownCall('github_search')],
    ['a failed call of its own', CONNECTED, ownCall('github_search', 'error')],
  ])('counts %s', async (_case, glyph, call) => {
    expect(await rowsOf(servers('github'), call)).toEqual([serverRow(glyph, 'github', '×1')]);
  });
});
