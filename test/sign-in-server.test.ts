import { expect, test } from 'vitest';
import { startSignInServer } from '../scripts/sample-session/sign-in-server.ts';

test('the sign-in server asks for a sign-in', async () => {
  const server = await startSignInServer();
  const response = await fetch(server.url, { method: 'POST', body: '{}' });
  await server.stop();
  expect(response.status).toBe(401);
  expect(response.headers.get('www-authenticate')).toBe('Bearer');
});
