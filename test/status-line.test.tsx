import { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test, vi } from 'vitest';
import { StatusLine } from '../src/plugins/status-line/status-line.tsx';
import type { Step, Turn } from '../src/plugins/status-line/turn.ts';

const colors = {
  base: RGBA.fromHex('#ffffff'),
  muted: RGBA.fromHex('#808080'),
};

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

type Row = { readonly text: string; readonly fg: (column: number) => RGBA | undefined };

async function drawRow(turn: Turn, width: number): Promise<Row> {
  const t = await testRender(
    (): JSX.Element => <StatusLine turn={turn} colors={colors} clock={() => 3500} />,
    { width, height: 1 },
  );
  // The first pass gives the Status line its width. The next pass draws the items for that width.
  await t.renderOnce();
  await t.renderOnce();
  const text = t.captureCharFrame().split('\n')[0]?.trimEnd() ?? '';
  const spans = t.captureSpans().lines[0]?.spans ?? [];
  t.renderer.destroy();
  const fg = (column: number): RGBA | undefined => {
    let start = 0;
    for (const span of spans) {
      if (column < start + span.width) {
        return span.fg;
      }
      start += span.width;
    }
    return undefined;
  };
  return { text, fg };
}

async function row(turn: Turn, width: number): Promise<string> {
  return (await drawRow(turn, width)).text;
}

// A copy of the opencode 2.5.1 footer row (`packages/tui/src/component/prompt/index.tsx:2098-2108`). The left box
// holds a 20-column location label. The opencode footer items are 15 columns wide and do not shrink.
function FooterRow(): JSX.Element {
  return (
    <box width="100%" flexDirection="row" justifyContent="space-between" gap={2}>
      <box flexGrow={1} flexShrink={1} minWidth={0}>
        <text wrapMode="none" truncate flexGrow={1} flexShrink={1}>
          {'x'.repeat(20)}
        </text>
      </box>
      <text wrapMode="none" flexShrink={0}>
        ctrl+p commands
      </text>
      <StatusLine turn={idle} colors={colors} clock={() => 3500} />
    </box>
  );
}

async function footerRows(widths: ReadonlyArray<number>): Promise<Array<string>> {
  const t = await testRender(FooterRow, { width: widths[0] ?? 0, height: 1 });
  const rows: Array<string> = [];
  for (const width of widths) {
    t.resize(width, 1);
    await t.renderOnce();
    await t.renderOnce();
    rows.push(t.captureCharFrame().split('\n')[0]?.trimEnd() ?? '');
  }
  t.renderer.destroy();
  return rows;
}

const LABEL = 'x'.repeat(20);
// opencode truncates the label in the middle.
const SHORT_LABEL = 'xxxx...xxxxx';
// At 80 columns, the left box grows to 26 columns.
const WIDE_LABEL = `${LABEL}${' '.repeat(6)}`;

describe('StatusLine', () => {
  test('draws only the speed stats of the last reply when the session is idle', async () => {
    expect(await row(idle, 60)).toBe('TTFT 0.8s · PP 1.2k t/s · TG 52 t/s');
  });

  test('draws a dash for each value before the first reply ends', async () => {
    expect(await row({ steps: [], running: false }, 60)).toBe('TTFT - · PP - · TG -');
  });

  test('draws ~ before the TG value while the reply runs', async () => {
    expect(await row(running, 60)).toBe('TTFT 0.8s · PP 1.2k t/s · TG ~50 t/s');
  });

  test('draws the labels and the separators in muted and the values in base', async () => {
    const { text, fg } = await drawRow(idle, 60);
    const at = (part: string): RGBA | undefined => fg(text.indexOf(part));
    expect({
      ttftLabel: at('TTFT'),
      ttftValue: at('0.8s'),
      separator: at('·'),
      ppLabel: at('PP'),
      ppValue: at('1.2k'),
      tgLabel: at('TG'),
      tgValue: at('52'),
    }).toEqual({
      ttftLabel: colors.muted,
      ttftValue: colors.base,
      separator: colors.muted,
      ppLabel: colors.muted,
      ppValue: colors.base,
      tgLabel: colors.muted,
      tgValue: colors.base,
    });
  });

  test('drops PP on a narrow line', async () => {
    expect(await row(idle, 30)).toBe('TTFT 0.8s · TG 52 t/s');
  });

  test('also drops TTFT on a narrower line, and keeps TG', async () => {
    expect(await row(idle, 12)).toBe('TG 52 t/s');
    expect(await row(running, 12)).toBe('TG ~50 t/s');
  });

  test('draws PP and TTFT again when the line gets wider after a narrow width', async () => {
    const t = await testRender(
      (): JSX.Element => <StatusLine turn={idle} colors={colors} clock={() => 3500} />,
      { width: 12, height: 1 },
    );
    await t.renderOnce();
    await t.renderOnce();
    const narrow = t.captureCharFrame().trimEnd();
    t.resize(60, 1);
    await t.renderOnce();
    await t.renderOnce();
    const wide = t.captureCharFrame().trimEnd();
    t.renderer.destroy();
    expect([narrow, wide]).toEqual(['TG 52 t/s', 'TTFT 0.8s · PP 1.2k t/s · TG 52 t/s']);
  });

  test('draws the TG estimate again on a timer while the reply runs', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    let now = 3500;
    const t = await testRender(
      (): JSX.Element => <StatusLine turn={running} colors={colors} clock={() => now} />,
      { width: 60, height: 1 },
    );
    await t.renderOnce();
    await t.renderOnce();
    const before = t.captureCharFrame().trimEnd();
    // The first step: 52 tokens in 1 s. The second step: 48 tokens in 2 s. TG is 100 tokens in 3 s.
    now = 4500;
    vi.advanceTimersByTime(1000);
    await t.renderOnce();
    const after = t.captureCharFrame().trimEnd();
    t.renderer.destroy();
    vi.useRealTimers();
    expect([before, after]).toEqual([
      'TTFT 0.8s · PP 1.2k t/s · TG ~50 t/s',
      'TTFT 0.8s · PP 1.2k t/s · TG ~33 t/s',
    ]);
  });

  test('stops the timer when the reply ends', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const [turn, setTurn] = createSignal(running);
    const t = await testRender(
      (): JSX.Element => <StatusLine turn={turn()} colors={colors} clock={() => 3500} />,
      { width: 60, height: 1 },
    );
    await t.renderOnce();
    const whileRunning = vi.getTimerCount();
    setTurn(idle);
    await t.renderOnce();
    const afterEnd = vi.getTimerCount();
    t.renderer.destroy();
    vi.useRealTimers();
    expect([whileRunning, afterEnd]).toEqual([1, 0]);
  });

  test('keeps its width next to a growing box in a row, as in the opencode footer row', async () => {
    const t = await testRender(
      (): JSX.Element => (
        <box flexDirection="row" gap={2}>
          <box flexGrow={1}>
            <text wrapMode="none">{'x'.repeat(10)}</text>
          </box>
          <StatusLine turn={idle} colors={colors} clock={() => 3500} />
        </box>
      ),
      { width: 60, height: 1 },
    );
    await t.renderOnce();
    await t.renderOnce();
    const text = t.captureCharFrame().split('\n')[0]?.trimEnd();
    t.renderer.destroy();
    expect(text).toBe(`${'x'.repeat(10)}${' '.repeat(15)}TTFT 0.8s · PP 1.2k t/s · TG 52 t/s`);
  });

  test('drops PP in a narrow footer row, and the opencode items keep their width', async () => {
    // The free width is 60 - 20 - 15 - 2 gaps of 2 = 21 columns.
    expect(await footerRows([60])).toEqual([`${LABEL}  ctrl+p commands  TTFT 0.8s · TG 52 t/s`]);
  });

  test('also drops TTFT in a narrower footer row, and keeps TG', async () => {
    // The free width is 11 columns.
    expect(await footerRows([50])).toEqual([`${LABEL}  ctrl+p commands  TG 52 t/s`]);
  });

  test('keeps TG when the free width is less than the width of TG, and the left box shrinks', async () => {
    expect(await footerRows([40])).toEqual([`${SHORT_LABEL}  ctrl+p commands  TG 52 t/s`]);
  });

  test('draws PP and TTFT again when the footer row gets wider after a narrow width', async () => {
    expect(await footerRows([80, 40, 80])).toEqual([
      `${WIDE_LABEL}  ctrl+p commands  TTFT 0.8s · PP 1.2k t/s · TG 52 t/s`,
      `${SHORT_LABEL}  ctrl+p commands  TG 52 t/s`,
      `${WIDE_LABEL}  ctrl+p commands  TTFT 0.8s · PP 1.2k t/s · TG 52 t/s`,
    ]);
  });
});
