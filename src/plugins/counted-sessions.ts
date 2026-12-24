import { isDeepStrictEqual } from 'node:util';
import { createMemo } from 'solid-js';
import type { SessionMessage, ToolCall } from '../host.ts';
import { isText } from '../is-text.ts';
import type { SessionData, SessionWork } from '../session-data.ts';
import { readCall } from '../tool-calls.ts';
import { loadFullHistory, loadSubagentHistories } from './full-history.ts';
import { countedMessages } from './known-messages.ts';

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

// The agent of a subagent at the time `created`: the agent of the newest call that started before. When the clocks disagree,
// each call can be later, and the first call then counts. The current session has no agent.
export const agentAt = (calls: CountedSession['calls'], created: number): string | undefined =>
  (calls.findLast((call) => call.created <= created) ?? calls[0])?.agent;

function subagentCall(part: ToolCall): ReadonlyArray<SubagentCall> {
  const call = readCall('subagent', part);
  const sessionID = call?.metadata('sessionID');
  const agent = call?.input('agent');
  return isText(sessionID) && isText(agent)
    ? [{ sessionID, agent, created: part.time.created }]
    : [];
}

const callsIn = (messages: ReadonlyArray<SessionMessage>): ReadonlyArray<SubagentCall> =>
  messages.flatMap((message) =>
    message.type === 'assistant'
      ? message.content.flatMap((part) => (part.type === 'tool' ? subagentCall(part) : []))
      : [],
  );

// The IDs of the subagents that the calls in the messages started or continued.
export const calledSubagents = (messages: ReadonlyArray<SessionMessage>): ReadonlySet<string> =>
  new Set(callsIn(messages).map(({ sessionID }) => sessionID));

type Found = Omit<CountedSession, 'calls'>;

const foundSession = (sessionID: string, work: SessionWork): Found => ({
  sessionID,
  messages: countedMessages(work),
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

// Gives the list that `read` makes from the counted sessions. Call it in each function of a Sidebar plugin that draws the list.
// The Sidebar calls such a function inside the error boundary of the Sidebar plugin, so an error in the list stays there.
export function createCountedList<List>(
  session: SessionData,
  read: (session: SessionData, counted: ReadonlyArray<CountedSession>) => List,
): () => List {
  const counted = createCountedSessions(session);
  // The messages change many times while a reply runs. An equal list draws nothing again.
  return createMemo(() => read(session, counted()), undefined, { equals: isDeepStrictEqual });
}
