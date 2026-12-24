// A small MCP server on stdin and stdout. Each tool answers `ok`.
// Run it with the names of its tools: node fake-mcp-server.ts get_issue,list_issues
import { createInterface } from 'node:readline';

interface Request {
  // A notification has no id and gets no answer.
  readonly id?: number | string;
  readonly method: string;
  readonly params?: { readonly protocolVersion?: string };
}

const tools = (process.argv[2] ?? '').split(',').map((name) => ({
  name,
  description: `The tool ${name}.`,
  inputSchema: { type: 'object', properties: {} },
}));

function resultOf({ method, params }: Request): object | undefined {
  switch (method) {
    case 'initialize': {
      return {
        protocolVersion: params?.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'fake-mcp-server', version: '1.0.0' },
      };
    }
    case 'tools/list': {
      return { tools };
    }
    case 'tools/call': {
      return { content: [{ type: 'text', text: 'ok' }] };
    }
    default: {
      return undefined;
    }
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- opencode sends only JSON-RPC messages.
  const request = JSON.parse(line) as Request;
  if (request.id !== undefined) {
    const result = resultOf(request);
    const outcome = result ? { result } : { error: { code: -32_601, message: 'Method not found' } };
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: request.id, ...outcome })}\n`);
  }
}
