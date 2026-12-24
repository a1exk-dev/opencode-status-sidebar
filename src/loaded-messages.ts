import type { Following } from './history/gap.ts';
import type { HistoryState, Messages } from './history/history.ts';
import type { SessionHistory } from './history/session-history.ts';
import { createSessionHistory } from './history/session-history.ts';
import { createSubagentTurn } from './history/subagent-turn.ts';
import type { Host } from './host.ts';
import { releaseAll } from './release-all.ts';

// The messages that the Plugin loads from the server, and the messages that opencode dropped. After a resume, opencode holds only the newest messages.
export type LoadedMessages = {
  // Loads the first page of a session, which has the newest messages, one time. Until the Solid owner ends, it also closes
  // each gap between the loaded messages and the messages that opencode holds. A gap appears when opencode dropped the
  // messages of the session and then holds only the newest ones again.
  readonly follow: (sessionID: string, following: Following) => void;
  // Asks for the next older page of a session. It sends a request only while the state is `partial`. When a gap is open, the
  // request closes the gap first, because the gap has the newest messages.
  readonly loadMore: (sessionID: string) => void;
  // The messages of a session that are older than the messages that opencode holds, from old to new: the loaded messages and
  // the messages that the Plugin saw live. A Solid reader gets them when they arrive.
  readonly list: (sessionID: string) => Messages;
  readonly state: (sessionID: string) => HistoryState;
  readonly stop: () => void;
};

// Keeps the messages of all sessions, so a return to a session tab loads only the pages of a gap. Until `stop`, a completed
// revert removes its messages, also in a session that is not on the screen.
export function createLoadedMessages({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'message'>;
  readonly data: Pick<Host['data'], 'on' | 'session'>;
}): LoadedMessages {
  const histories = new Map<string, SessionHistory>();
  const turn = createSubagentTurn();
  const historyOf = (sessionID: string): SessionHistory => {
    const known = histories.get(sessionID);
    if (known !== undefined) {
      return known;
    }
    const history = createSessionHistory({ sessionID, client, session: data.session, turn });
    histories.set(sessionID, history);
    return history;
  };
  return {
    follow: (sessionID, following) => historyOf(sessionID).follow(following),
    loadMore: (sessionID) => historyOf(sessionID).loadMore(),
    list: (sessionID) => historyOf(sessionID).list(),
    state: (sessionID) => historyOf(sessionID).state(),
    stop: releaseAll([
      data.on('session.revert.staged', ({ data: { sessionID } }) => {
        histories.get(sessionID)?.stageRevert();
      }),
      data.on('session.revert.committed', ({ data: { sessionID, to } }) => {
        histories.get(sessionID)?.completeRevert(to);
      }),
      () => {
        for (const history of histories.values()) {
          history.stop();
        }
      },
    ]),
  };
}
