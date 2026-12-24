// A remote MCP server that answers each request with 401, so opencode shows that the server needs a sign-in.
import { once } from 'node:events';
import { createServer } from 'node:http';
import { urlOf } from './url-of.ts';

export interface SignInServer {
  readonly url: string;
  stop(): Promise<void>;
}

export async function startSignInServer(): Promise<SignInServer> {
  const server = createServer((_, response) => {
    response.writeHead(401, { 'www-authenticate': 'Bearer' }).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `${urlOf(server)}/mcp`,
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}
