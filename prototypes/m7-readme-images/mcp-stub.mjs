// PROTOTYPE. A small MCP server with fixed tools: `node mcp-stub.mjs <tool>,<tool>...`
import { createInterface } from 'node:readline';
const tools = process.argv[2].split(',').map((name) => ({
  name, description: `The tool ${name}.`, inputSchema: { type: 'object', properties: {} },
}));
const answers = {
  initialize: (p) => ({ protocolVersion: p.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'stub', version: '1.0.0' } }),
  'tools/list': () => ({ tools }),
  'tools/call': () => ({ content: [{ type: 'text', text: 'ok' }] }),
};
createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) return;
  const result = answers[method]?.(params);
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...(result ? { result } : { error: { code: -32601, message: 'no' } }) })}\n`);
});
