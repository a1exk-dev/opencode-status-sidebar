import { createMemo } from 'solid-js';
import type { SessionMessage, ToolCall } from '../host.ts';
import type { SessionData, SessionWork } from '../session-data.ts';
import { SUBAGENT_TOOL } from '../subagent-tool.ts';
import { beforeRevert } from './before-revert.ts';
import { loadFullHistory, loadSubagentHistories } from './full-history.ts';
import { knownMessages } from './known-messages.ts';

// A session whose work shows in the Sidebar: the current session or one of its subagents.
export type CountedSession = {
  readonly sessionID: string;
  // The agent name of a subagent. It is undefined for the current session.
  readonly agent: string | undefined;
  // The messages that count, from old to new. The reverted messages do not count.
  readonly messages: ReadonlyArray<SessionMessage>;
  // True while opencode works in the session.
  readonly running: boolean;
};

type Subagent = { readonly sessionID: string; readonly agent: string };

// The model and the server give the values, so each value can have any type.
const isName = (value: unknown): value is string => typeof value === 'string' && value !== '';

function subagentOf({ name, state }: ToolCall): ReadonlyArray<Subagent> {
  if (name !== SUBAGENT_TOOL || state.status === 'streaming') {
    return [];
  }
  const sessionID = state.metadata?.['sessionID'];
  const agent = state.input['agent'];
  return isName(sessionID) && isName(agent) ? [{ sessionID, agent }] : [];
}

const subagentsIn = (messages: ReadonlyArray<SessionMessage>): ReadonlyArray<Subagent> =>
  messages.flatMap((message) =>
    message.type === 'assistant'
      ? message.content.flatMap((part) => (part.type === 'tool' ? subagentOf(part) : []))
      : [],
  );

const countedSession = (
  sessionID: string,
  agent: string | undefined,
  work: SessionWork,
): CountedSession => ({
  sessionID,
  agent,
  // The first reverted message can be in each of the 2 message lists.
  messages: beforeRevert(knownMessages(work), work.revertedFrom()),
  running: work.running(),
});

// The current session, then its subagents of each level. Only a call in a message that counts gives a subagent. More than one
// call can continue the same subagent, and the first call then gives the agent name.
function findSessions(session: SessionData): ReadonlyArray<CountedSession> {
  const main = countedSession(session.sessionID(), undefined, session);
  const found = new Map([[main.sessionID, main]]);
  // The loop also reads the sessions that it adds.
  for (const { messages } of found.values()) {
    for (const { sessionID, agent } of subagentsIn(messages)) {
      if (!found.has(sessionID)) {
        found.set(sessionID, countedSession(sessionID, agent, session.subagent(sessionID)));
      }
    }
  }
  return Array.from(found.values());
}

// Gives the sessions that count for the current session, and loads the full history of each of them. The older messages
// can have more subagents.
export function createCountedSessions(session: SessionData): () => ReadonlyArray<CountedSession> {
  const sessions = createMemo(() => findSessions(session));
  loadFullHistory(session);
  loadSubagentHistories(session, () =>
    sessions()
      .slice(1)
      .map(({ sessionID }) => sessionID),
  );
  return sessions;
}
