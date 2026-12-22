import type { SessionMessage } from '../host.ts';
import type { SessionData } from '../session-data.ts';
import { beforeRevert } from './before-revert.ts';
import { knownMessages } from './known-messages.ts';

// A session whose work shows in the Sidebar.
export type CountedSession = {
  // The messages that count, from old to new. The reverted messages do not count.
  readonly messages: ReadonlyArray<SessionMessage>;
  // True while opencode works in the session.
  readonly running: boolean;
};

// The sessions that count for the current session. This is only the current session.
export const countedSessions = (session: SessionData): ReadonlyArray<CountedSession> => [
  {
    // The first reverted message can be in each of the 2 message lists.
    messages: beforeRevert(knownMessages(session), session.revertedFrom()),
    running: session.running(),
  },
];
