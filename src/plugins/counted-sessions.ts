import { createMemo } from 'solid-js';
import type { SessionMessage, ToolCall } from '../host.ts';
import type { SessionData, SessionWork } from '../session-data.ts';
import { SUBAGENT_TOOL } from '../subagent-tool.ts';
import { beforeRevert } from './before-revert.ts';
import { loadFullHistory, loadSubagentHistories } from './full-history.ts';
import { knownMessages } from './known-messages.ts';

// A call that starts a subagent or continues it. Each call can give a different agent to the same subagent.
export type SubagentCall = {
  readonly sessionID: string;
  readonly agent: string;
  readonly created: number;
};

// A session whose work shows in the Sidebar: the current session or one of its subagents.
export type CountedSession = {
  readonly sessionID: string;
  // The calls that started or continued a subagent, from old to new. The list is empty only for the current session.
  readonly calls: ReadonlyArray<SubagentCall>;
  // The messages that count, from old to new. The reverted messages do not count.
  readonly messages: ReadonlyArray<SessionMessage>;
  // True while opencode works in the session.
  readonly running: boolean;
};

// The model and the server give the values, so each value can have any type.
const isName = (value: unknown): value is string => typeof value === 'string' && value !== '';

function subagentCall({ name, time, state }: ToolCall): ReadonlyArray<SubagentCall> {
  if (name !== SUBAGENT_TOOL || state.status === 'streaming') {
    return [];
  }
  const sessionID = state.metadata?.['sessionID'];
  const agent = state.input['agent'];
  return isName(sessionID) && isName(agent) ? [{ sessionID, agent, created: time.created }] : [];
}

const callsIn = (messages: ReadonlyArray<SessionMessage>): ReadonlyArray<SubagentCall> =>
  messages.flatMap((message) =>
    message.type === 'assistant'
      ? message.content.flatMap((part) => (part.type === 'tool' ? subagentCall(part) : []))
      : [],
  );

type Found = Omit<CountedSession, 'calls'>;

const foundSession = (sessionID: string, work: SessionWork): Found => ({
  sessionID,
  // The first reverted message can be in each of the 2 message lists.
  messages: beforeRevert(knownMessages(work), work.revertedFrom()),
  running: work.running(),
});

// The current session, then its subagents of each level. Only a call in a message that counts gives a subagent.
function findSessions(session: SessionData): ReadonlyArray<CountedSession> {
  const main = foundSession(session.sessionID(), session);
  const found = new Map([[main.sessionID, main]]);
  const calls: Array<SubagentCall> = [];
  // The loop also reads the sessions that it adds.
  for (const { messages } of found.values()) {
    for (const call of callsIn(messages)) {
      const { sessionID } = call;
      if (sessionID !== main.sessionID) {
        calls.push(call);
      }
      if (!found.has(sessionID)) {
        found.set(sessionID, foundSession(sessionID, session.subagent(sessionID)));
      }
    }
  }
  const callsOf = Map.groupBy(
    calls.toSorted((a, b) => a.created - b.created),
    ({ sessionID }) => sessionID,
  );
  return Array.from(found.values(), (one) => ({ ...one, calls: callsOf.get(one.sessionID) ?? [] }));
}

// Gives the sessions that count for the current session, and loads the full history of each of them. The older messages
// can have more subagents.
export function createCountedSessions(session: SessionData): () => ReadonlyArray<CountedSession> {
  const sessions = createMemo(() => findSessions(session));
  loadFullHistory(session);
  loadSubagentHistories(session, () =>
    sessions()
      .slice(1)
      .map(({ sessionID, calls }) => ({ sessionID, newestCall: calls.at(-1)?.created ?? 0 })),
  );
  return sessions;
}
