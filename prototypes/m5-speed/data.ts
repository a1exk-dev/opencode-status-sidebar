// PROTOTYPE. Fake turns. The real turnStats calculates the values from them.
import { type Stats, turnStats } from '../../src/plugins/speed/stats.ts';
import type { Step, Turn } from '../../src/plugins/speed/turn.ts';

export type Old = { readonly ttft: number; readonly pp: number; readonly tg: number };
export type View = {
  readonly stats: Stats;
  readonly running: boolean;
  // The parts of the turn in ms: the wait for the first token, and the time that the model wrote.
  readonly wait: number;
  readonly write: number;
  // The values of the turns before this turn.
  readonly history: ReadonlyArray<Old>;
  // TG for each part of this turn, for variant D4 only.
  readonly curve: ReadonlyArray<number>;
};
const old = (values: ReadonlyArray<number>, wait: number): ReadonlyArray<Old> =>
  values.map((tg, index) => {
    const ttft = wait * (1 + 0.5 * Math.sin(index * 1.7));
    return { ttft, pp: 11_000_000 / ttft, tg };
  });
const HISTORY = old([44, 51, 47, 62, 58, 39, 45, 52, 55, 41, 49, 53, 60, 46], 1300);
const LONG = old(Array.from({ length: 60 }, (_, index) => 50 + 9 * Math.sin(index * 0.9) + 5 * Math.sin(index * 2.3)), 1300);
const curve = (count: number, speed: number): ReadonlyArray<number> =>
  Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => speed * (1 + 0.15 * Math.sin(index * 0.8) + 0.06 * Math.sin(index * 2.9)));
const step = (created: number, wait: number, write: number, input: number, output: number): Step => ({
  id: String(created),
  created,
  firstToken: created + wait,
  streamed: created + wait + write,
  tokens: { input, output, reasoning: 0, cache: { read: 0, write: 0 } },
  chars: 0,
});
const done = (...steps: Array<Step>): Turn => ({ steps, running: false });

// 14 s in a loop: 2 s of wait, 8 s of reply, 4 s with the final values.
function live(now: number): Turn {
  const at = now % 14_000;
  const created = now - at;
  if (at < 2000) return { steps: [{ id: 'x', created, chars: 0 }], running: true };
  if (at >= 10_000) return done(step(created, 2000, 8000, 11_250, 408));
  const chars = ((at - 2000) / 1000) * 4 * (46 + 7 * Math.sin(at / 900));
  return { steps: [{ id: 'x', created, firstToken: created + 2000, chars }], running: true };
}

const TURNS: ReadonlyArray<{ readonly name: string; readonly turn: (now: number) => Turn; readonly history?: ReadonlyArray<Old> }> = [
  { name: 'live, in a loop', turn: live },
  { name: 'ended', turn: () => done(step(0, 1200, 14_000, 11_250, 672)) },
  { name: 'ended, 3 steps', turn: () => done(step(0, 1800, 4000, 24_600, 210), step(9000, 900, 9000, 900, 480), step(22_000, 700, 21_000, 700, 1130)) },
  { name: 'slow local model', turn: () => done(step(0, 14_600, 92_000, 4520, 828)), history: old([9, 8, 9, 10, 9, 8, 9], 14_000) },
  { name: 'second turn', turn: () => done(step(0, 1200, 14_000, 11_250, 672)), history: old([44], 1300) },
  { name: '60 older turns', turn: () => done(step(0, 1200, 14_000, 11_250, 672)), history: LONG },
  { name: 'waits for a token', turn: (now) => ({ steps: [{ id: 'x', created: now - (now % 60_000), chars: 0 }], running: true }) },
  { name: 'interrupted', turn: () => ({ steps: [{ id: 'x', created: 0, firstToken: 1200, chars: 800 }], running: false }) },
  { name: 'no reply yet', turn: () => ({ steps: [], running: false }), history: [] },
];
export const NAMES = TURNS.map((item) => item.name);

export function view(index: number, now: number): View {
  const item = TURNS[index]!;
  const turn = item.turn(now);
  let wait = 0;
  let write = 0;
  for (const each of turn.steps) {
    const end = turn.running ? now : each.created;
    wait += (each.firstToken ?? end) - each.created;
    if (each.firstToken !== undefined) write += Math.max(0, (each.streamed ?? end) - each.firstToken);
  }
  const stats = turnStats(turn, now);
  return { stats, curve: curve(write / 500, stats.tg ?? 48), running: turn.running, wait, write, history: item.history ?? HISTORY };
}
