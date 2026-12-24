// A remote MCP server that answers each request with 401, so opencode shows that the server needs a sign-in.
import { createServer } from 'node:http';
import { listen } from './listen.ts';
import type { Listener } from './listen.ts';

export async function startSignInServer(): Promise<Listener> {
  const { url, stop } = await listen(
    createServer((_, response) => {
      response.writeHead(401, { 'www-authenticate': 'Bearer' }).end();
    }),
  );
  return { url: `${url}/mcp`, stop };
}
