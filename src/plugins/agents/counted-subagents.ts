import type { SessionData } from '../../session-data.ts';
import type { Subagent } from '../../subagents.ts';
import type { CountedSession } from '../counted-sessions.ts';
import { calledSubagents } from '../counted-sessions.ts';
import { countedMessages, knownMessages } from '../known-messages.ts';

// Gives the IDs of the subagents that count: those that no revert hides.
export type CountSubagents = (
  session: SessionData,
  counted: ReadonlyArray<CountedSession>,
) => ReadonlySet<string>;

// A subagent counts when a `subagent` call of a counted session counts, as for `Skills` and `MCP`. Those have nothing to show
// for a subagent with no known call. Here, opencode gives such a subagent, so its parent and the history of its parent decide.
export function createCountSubagents(): CountSubagents {
  // The subagents that had a reverted call. After a completed revert, the call is not known anymore, and the Plugin can load
  // the history again. This memory keeps such a subagent hidden until the history is complete.
  const reverted = new Set<string>();
  return (session, counted) => {
    const subagents = new Map(session.subagents().map((one) => [one.sessionID, one]));
    const called = new Set(counted.map(({ sessionID }) => sessionID));
    const countsByCall = (sessionID: string, parentID: string | undefined): boolean => {
      const parent =
        parentID === undefined || parentID === session.sessionID()
          ? session
          : session.subagent(parentID);
      if (calledSubagents(countedMessages(parent)).has(sessionID)) {
        return true;
      }
      if (calledSubagents(knownMessages(parent)).has(sessionID)) {
        reverted.add(sessionID);
      }
      return !reverted.has(sessionID) && parent.historyState() !== 'complete';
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
  };
}
