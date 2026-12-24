import type { Host } from '../host.ts';
import { keptMessage } from '../kept-message.ts';
import type { Page } from './history.ts';

// The size of a page, which is the maximum of the server. A smaller page is the last one.
const LIMIT = 200;

// Reads a page of the messages of a session. With no cursor, it reads the newest page.
export async function readMessagePage(
  { message }: Pick<Host['client'], 'message'>,
  sessionID: string,
  cursor: string | undefined,
): Promise<Page> {
  // There is no filter for the message type, because the user messages separate the turns.
  const page = await message.list({
    sessionID,
    limit: LIMIT,
    ...(cursor === undefined ? { order: 'desc' } : { cursor }),
  });
  return {
    messages: page.data.map(keptMessage).toReversed(),
    cursor: page.data.length < LIMIT ? undefined : (page.cursor.next ?? undefined),
  };
}
