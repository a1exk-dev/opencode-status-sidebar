import type { SessionMessage } from '../host.ts';
import type { SessionData } from '../session-data.ts';

// All messages of the session that the Plugin knows, from old to new, also the reverted messages.
export const knownMessages = (
  session: Pick<SessionData, 'olderMessages' | 'messages'>,
): ReadonlyArray<SessionMessage> => [...session.olderMessages(), ...session.messages()];
