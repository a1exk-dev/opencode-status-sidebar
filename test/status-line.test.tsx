import { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import { StatusLine } from '../src/plugins/status-line/status-line.tsx';
import type { Step, Turn } from '../src/plugins/status-line/turn.ts';

const colors = {
  base: RGBA.fromHex('#ffffff'),
  muted: RGBA.fromHex('#808080'),
  accent: RGBA.fromHex('#ff8000'),
};
const keys = { interrupt: 'esc', commands: 'ctrl+p' };

// TTFT 800 ms, PP 1.2k t/s, and 52 tokens in 1 s of streaming.
const done: Step = {
  id: 'a1',
  created: 0,
  firstToken: 800,
  streamed: 1800,
  tokens: { input: 900, output: 52, reasoning: 0, cache: { read: 0, write: 60 } },
  chars: 0,
};
const idle: Turn = { steps: [done], running: false };
// A second step that streamed 192 characters (48 tokens) in the 1 s from its first token to the clock.
const running: Turn = {
  steps: [done, { id: 'a2', created: 2000, firstToken: 2500, chars: 192 }],
  running: true,
};

async function row(turn: Turn, width: number): Promise<string> {
  const t = await testRender(
    (): JSX.Element => <StatusLine turn={turn} keys={keys} colors={colors} clock={() => 3500} />,
    { width, height: 1 },
  );
  // The first pass gives the Status line its width. The next pass draws the items for that width.
  await t.renderOnce();
  await t.renderOnce();
  const frame = t.captureCharFrame();
  t.renderer.destroy();
  return frame.split('\n')[0]?.trimEnd() ?? '';
}

describe('StatusLine', () => {
  test('draws the stats, the spinner, and the interrupt hint while a reply runs', async () => {
    expect(await row(running, 60)).toBe(
      'TTFT 0.8s · PP 1.2k t/s · TG ~50 t/s         ⠋ esc interrupt',
    );
  });

  test('draws the stats and the commands hint when the session is idle', async () => {
    expect(await row(idle, 60)).toBe(
      'TTFT 0.8s · PP 1.2k t/s · TG 52 t/s          ctrl+p commands',
    );
  });

  test('drops the commands hint and PP on a narrow line', async () => {
    expect(await row(idle, 30)).toBe('TTFT 0.8s · TG 52 t/s');
  });

  test('keeps TG and the spinner on a very narrow line', async () => {
    expect(await row(running, 26)).toBe('TG ~50 t/s ⠋ esc interrupt');
  });
});
