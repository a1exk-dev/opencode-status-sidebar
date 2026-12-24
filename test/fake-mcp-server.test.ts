import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { startSignInServer } from '../scripts/sample-session/sign-in-server.ts';

const SERVER = fileURLToPath(
  new URL('../scripts/sample-session/fake-mcp-server.ts', import.meta.url),
);

test('the fake MCP server gives its tools, and each tool answers', async () => {
  const server = spawn(process.execPath, [SERVER, 'get_issue,list_issues']);
  const requests = [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list' },
    { id: 3, method: 'tools/call', params: { name: 'get_issue', arguments: {} } },
    { id: 4, method: 'resources/list' },
  ];
  server.stdin.end(
    requests.map((request) => `${JSON.stringify({ jsonrpc: '2.0', ...request })}\n`).join(''),
  );
  const answers: Array<unknown> = [];
  for await (const line of createInterface({ input: server.stdout })) {
    answers.push(JSON.parse(line));
  }

  const tool = { inputSchema: { type: 'object', properties: {} } };
  expect(answers).toEqual([
    {
      jsonrpc: '2.0',
      id: 1,
      result: {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'fake-mcp-server', version: '1.0.0' },
      },
    },
    {
      jsonrpc: '2.0',
      id: 2,
      result: {
        tools: [
          { name: 'get_issue', description: 'The tool get_issue.', ...tool },
          { name: 'list_issues', description: 'The tool list_issues.', ...tool },
        ],
      },
    },
    { jsonrpc: '2.0', id: 3, result: { content: [{ type: 'text', text: 'ok' }] } },
    { jsonrpc: '2.0', id: 4, error: { code: -32_601, message: 'Method not found' } },
  ]);
  if (server.exitCode === null) {
    await once(server, 'exit');
  }
  expect(server.exitCode).toBe(0);
});

test('the sign-in server asks for a sign-in', async () => {
  const server = await startSignInServer();
  const response = await fetch(server.url, { method: 'POST', body: '{}' });
  await server.stop();
  expect(response.status).toBe(401);
  expect(response.headers.get('www-authenticate')).toBe('Bearer');
});
