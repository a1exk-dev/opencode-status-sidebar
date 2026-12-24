import type { Host, SessionMessage } from './host.ts';

// The messages that opencode holds for a session, with no prompt that waits. The model did not get such a prompt, so the
// prompt belongs to no turn. After the delivery, opencode moves the prompt to the end of the messages.
export function deliveredMessages(
  { message, pending }: Pick<Host['data']['session'], 'message' | 'pending'>,
  sessionID: string,
): ReadonlyArray<SessionMessage> {
  const messages = message.list(sessionID);
  const waiting = new Set(pending.list(sessionID).map(({ id }) => id));
  return waiting.size === 0 ? messages : messages.filter(({ id }) => !waiting.has(id));
}
