import type { Server } from 'node:http';

// The base URL of a server that listens on a free port of 127.0.0.1.
export function urlOf(server: Server): string {
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server does not listen on a port.');
  }
  return `http://127.0.0.1:${address.port}`;
}
