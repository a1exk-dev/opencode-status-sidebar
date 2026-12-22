import type { SessionData } from '../../session-data.ts';
import { beforeRevert } from '../before-revert.ts';
import type { Bars } from './chart.ts';
import type { Stats } from './stats.ts';
import { turnStats } from './stats.ts';
import { turnsFromMessages } from './turn.ts';

// `last` has the values of the last turn, and `bars` has TG of each turn.
export type SpeedValues = { readonly last: Stats; readonly bars: Bars };

// The values of the session at the time `now`.
export function speedValues(
  {
    messages,
    olderMessages,
    revertedFrom,
    streamedLength,
  }: Pick<SessionData, 'messages' | 'olderMessages' | 'revertedFrom' | 'streamedLength'>,
  now: number,
): SpeedValues {
  // The first reverted message can be in each of the 2 lists.
  const counted = beforeRevert([...olderMessages(), ...messages()], revertedFrom());
  const turns = turnsFromMessages(counted, streamedLength);
  const last = turnStats(turns.last, now);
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
