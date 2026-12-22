import type { SessionData } from '../../session-data.ts';
import { countedMessages } from '../known-messages.ts';
import type { Bars } from './chart.ts';
import type { Stats } from './stats.ts';
import { turnStats } from './stats.ts';
import { turnsFromMessages } from './turn.ts';

// `last` has the values of the last turn, and `bars` has TG of each turn.
export type SpeedValues = { readonly last: Stats; readonly bars: Bars };

// The values of the session at the time `now`.
export function speedValues(
  session: Pick<
    SessionData,
    'messages' | 'olderMessages' | 'revertedFrom' | 'running' | 'streamedLength'
  >,
  now: number,
): SpeedValues {
  const turns = turnsFromMessages(
    countedMessages(session),
    session.streamedLength,
    session.running(),
  );
  // While a revert is active, the last turn here is an older turn of the session. An older turn never runs.
  const lastTurn =
    session.revertedFrom() === undefined ? turns.last : { ...turns.last, running: false };
  const last = turnStats(lastTurn, now);
  // A last turn with no user message has no older turn, so the chart does not show its bar.
  const older = turns.older.flatMap((turn) => turnStats(turn, now).tg ?? []);
  return {
    last,
    bars: {
      speeds: last.tg === undefined ? older : [...older, last.tg],
      hasLastTurn: last.tg !== undefined,
    },
  };
}
