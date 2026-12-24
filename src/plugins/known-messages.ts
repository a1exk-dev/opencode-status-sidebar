import type { SessionMessage } from '../host.ts';
import type { SessionWork } from '../session-data.ts';
import { beforeRevert } from './before-revert.ts';

type KnownWork = Pick<SessionWork, 'olderMessages' | 'messages'>;

// All messages of the session that the Plugin knows, from old to new, also the reverted messages.
export const knownMessages = (work: KnownWork): ReadonlyArray<SessionMessage> => [
  ...work.olderMessages(),
  ...work.messages(),
];

// The known messages that count, from old to new. The reverted messages do not count. The first reverted message can be in
// each of the 2 message lists.
export const countedMessages = (
  work: KnownWork & Pick<SessionWork, 'revertedFrom'>,
): ReadonlyArray<SessionMessage> => beforeRevert(knownMessages(work), work.revertedFrom());
