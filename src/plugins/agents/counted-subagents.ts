import type { SessionData, SessionWork } from '../../session-data.ts';
import type { Subagent } from '../../subagents.ts';
import type { CountedSession } from '../counted-sessions.ts';
import { calledSubagents } from '../counted-sessions.ts';
import { countedMessages, knownMessages } from '../known-messages.ts';

// The session that started a subagent.
const parentWork = (session: SessionData, parentID: string | undefined): SessionWork =>
  parentID === undefined || parentID === session.sessionID() ? session : session.subagent(parentID);

// Gives the IDs of the subagents with a known call that an active revert hides.
export const revertedSubagents = (session: SessionData): ReadonlyArray<string> =>
  session
    .subagents()
    .filter(({ sessionID, parentID }) => {
      const parent = parentWork(session, parentID);
      return (
        parent.revertedFrom() !== undefined &&
        calledSubagents(knownMessages(parent)).has(sessionID) &&
        !calledSubagents(countedMessages(parent)).has(sessionID)
      );
    })
    .map(({ sessionID }) => sessionID);

// Gives the IDs of the subagents that count: those that no revert hides. A subagent counts when a `subagent` call of a
// counted session counts, as for `Skills` and `MCP`. Those have nothing to show for a subagent with no known call. Here,
// opencode gives such a subagent, so its parent and the history of its parent decide.
export function countedSubagents(
  session: SessionData,
  counted: ReadonlyArray<CountedSession>,
  // The subagents that a revert hid. After a completed revert, the Plugin does not know the call anymore.
  reverted: ReadonlySet<string>,
): ReadonlySet<string> {
  const subagents = new Map(session.subagents().map((one) => [one.sessionID, one]));
  const called = new Set(counted.map(({ sessionID }) => sessionID));
  const countsByCall = (sessionID: string, parentID: string | undefined): boolean => {
    const parent = parentWork(session, parentID);
    if (calledSubagents(countedMessages(parent)).has(sessionID)) {
      return true;
    }
    return (
      !reverted.has(sessionID) &&
      !calledSubagents(knownMessages(parent)).has(sessionID) &&
      parent.historyState() !== 'complete'
    );
  };
  const counts = ({ sessionID, parentID, fromScript }: Subagent): boolean => {
    if (fromScript || called.has(sessionID)) {
      return true;
    }
    const parent = parentID === undefined ? undefined : subagents.get(parentID);
    const own = countsByCall(sessionID, parentID);
    return own && (parent === undefined || counts(parent));
  };
  return new Set(
    Array.from(subagents.values())
      .filter(counts)
      .map(({ sessionID }) => sessionID),
  );
}
