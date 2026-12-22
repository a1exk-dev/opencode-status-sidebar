import type { Step, Turn } from './turn.ts';

// The token counts arrive only when a step ends. While a step streams, the estimate uses this text length for 1 token.
const CHARS_PER_TOKEN = 4;

// ttft in ms, pp and tg in tokens per second. A value is not there when the turn has no data for it.
// While the turn runs, `tg` is an estimate.
export type Stats = {
  readonly ttft?: number;
  readonly pp?: number;
  readonly tg?: number;
  readonly running: boolean;
};

type Output = { readonly tokens: number; readonly ms: number };

// `streaming` is true for the one step that can still get text.
function stepOutput(step: Step, streaming: boolean, now: number): Output | undefined {
  if (step.firstToken === undefined) {
    return undefined;
  }
  if (step.tokens !== undefined && step.streamed !== undefined) {
    return {
      tokens: step.tokens.output + step.tokens.reasoning,
      ms: step.streamed - step.firstToken,
    };
  }
  // The first token arrives before its text. With no text, the estimate is 0, so TG is not there.
  if (streaming && step.tokens === undefined && step.chars > 0) {
    // The tools of the step run after the end of its stream and before its token counts arrive.
    return { tokens: step.chars / CHARS_PER_TOKEN, ms: (step.streamed ?? now) - step.firstToken };
  }
  return undefined;
}

export function turnStats(turn: Turn, now: number): Stats {
  const first = turn.hasStart ? turn.steps[0] : undefined;
  const ttft = first?.firstToken === undefined ? undefined : first.firstToken - first.created;
  const pp =
    first?.tokens !== undefined && ttft !== undefined && ttft > 0
      ? (first.tokens.input + first.tokens.cache.write) / (ttft / 1000)
      : undefined;
  let tokens = 0;
  let ms = 0;
  const last = turn.steps.at(-1);
  for (const step of turn.steps) {
    const output = stepOutput(
      step,
      turn.running && step === last && step.completed === undefined,
      now,
    );
    if (output !== undefined) {
      tokens += output.tokens;
      ms += output.ms;
    }
  }
  return { ttft, pp, tg: ms > 0 ? tokens / (ms / 1000) : undefined, running: turn.running };
}
