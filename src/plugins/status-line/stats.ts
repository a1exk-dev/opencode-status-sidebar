import type { Step, Turn } from './turn.ts';

// The token counts arrive only when a step ends. While a step streams, the estimate uses this text length for 1 token.
export const CHARS_PER_TOKEN = 4;

// ttft in ms, pp and tg in tokens per second. A value is not there when the turn has no data for it.
// `estimate` is true while the reply runs, because TG then uses the streamed text length.
export type Stats = {
  readonly ttft?: number;
  readonly pp?: number;
  readonly tg?: number;
  readonly estimate: boolean;
};

type Output = { readonly tokens: number; readonly ms: number };

function stepOutput(step: Step, running: boolean, now: number): Output | undefined {
  if (step.firstToken === undefined) {
    return undefined;
  }
  if (step.tokens !== undefined && step.streamed !== undefined) {
    return {
      tokens: step.tokens.output + step.tokens.reasoning,
      ms: step.streamed - step.firstToken,
    };
  }
  if (running && step.tokens === undefined) {
    return { tokens: step.chars / CHARS_PER_TOKEN, ms: now - step.firstToken };
  }
  return undefined;
}

export function turnStats(turn: Turn, now: number): Stats {
  const stats: { ttft?: number; pp?: number; tg?: number; estimate: boolean } = {
    estimate: turn.running,
  };
  const first = turn.steps[0];
  if (first?.firstToken !== undefined) {
    const ttft = first.firstToken - first.created;
    stats.ttft = ttft;
    if (first.tokens !== undefined && ttft > 0) {
      stats.pp = (first.tokens.input + first.tokens.cache.write) / (ttft / 1000);
    }
  }
  let tokens = 0;
  let ms = 0;
  for (const step of turn.steps) {
    const output = stepOutput(step, turn.running, now);
    if (output !== undefined) {
      tokens += output.tokens;
      ms += output.ms;
    }
  }
  if (ms > 0) {
    stats.tg = tokens / (ms / 1000);
  }
  return stats;
}
