import type { SessionData } from '../../session-data.ts';
import { beforeRevert } from '../before-revert.ts';
import type { Stats } from './stats.ts';
import { turnStats } from './stats.ts';
import { turnFromMessages } from './turn.ts';

// The values of the last turn at the time `now`.
export function lastTurnValues(
  {
    messages,
    revertedFrom,
    streamedLength,
  }: Pick<SessionData, 'messages' | 'revertedFrom' | 'streamedLength'>,
  now: number,
): Stats {
  return turnStats(turnFromMessages(beforeRevert(messages(), revertedFrom()), streamedLength), now);
}
