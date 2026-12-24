import { once } from 'node:events';
import type { Server } from 'node:http';

export interface Listener {
  // The base URL of the server.
  readonly url: string;
  readonly stop: () => Promise<void>;
}

// Starts a server on a free port of 127.0.0.1.
export async function listen(server: Server): Promise<Listener> {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server does not listen on a port.');
  }
  return {
    url: `http://127.0.0.1:${address.port}`,
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}
