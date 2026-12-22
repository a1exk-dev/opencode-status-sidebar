import type { SessionData } from '../../session-data.ts';
import { beforeRevert } from '../before-revert.ts';
import type { Stats } from './stats.ts';
import { turnStats } from './stats.ts';
import { turnFromMessages } from './turn.ts';

// The values of the last turn. A value is not there when the turn has no data for it.
export type SpeedValues = Pick<Stats, 'ttft' | 'pp' | 'tg'>;

export function lastTurnValues(
  { messages, revertedFrom }: Pick<SessionData, 'messages' | 'revertedFrom'>,
  now: number,
): SpeedValues {
  const turn = turnFromMessages(beforeRevert(messages(), revertedFrom()));
  const { ttft, pp, tg, estimate } = turnStats(turn, now);
  // TG of a turn that runs is an estimate, and the Sidebar plugin does not show it.
  return { ttft, pp, tg: estimate ? undefined : tg };
}
