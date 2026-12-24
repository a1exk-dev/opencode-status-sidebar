import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import { Mark } from '../src/parts/mark.tsx';
import type { TallyItem } from '../src/parts/tally.tsx';
import { Tally } from '../src/parts/tally.tsx';
import type { Draw, StubPlugin } from './draw-sidebar.tsx';
import { body, drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const { faint, feedback } = theme.text;
const accent = theme.hue.accent[500];

const withTally = (items: () => ReadonlyArray<TallyItem>): StubPlugin => ({
  id: 'todo',
  title: 'Todo',
  render: body('task row'),
  summary: (): JSX.Element => <Tally items={items()} />,
});

// Draws a folded Sidebar plugin with a tally. The title `▶ Todo:` has 7 columns.
const drawTally = async (items: () => ReadonlyArray<TallyItem>, width = 30): Promise<Draw> =>
  await drawSidebar([withTally(items)], { folded: () => ({ todo: true }), width });

describe('Tally', () => {
  test('draws each mark, 2 spaces, and its count in the color of the mark, with 2 spaces between items', async () => {
    const d = await drawTally(() => [
      { mark: 'done', count: 12 },
      { mark: 'waiting', count: 4 },
    ]);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:            \u{F0133}  12  \u{F0130}  4');
    expect([19, 22, 26, 29].map((column) => d.fg(0, column))).toEqual([
      feedback.success.base,
      feedback.success.base,
      faint,
      faint,
    ]);
    d.destroy();
  });

  test('puts the work in progress first and keeps the sequence of the other items', async () => {
    const d = await drawTally(() => [
      { mark: 'failed', count: 1 },
      { mark: 'done', count: 2 },
      { mark: 'in-progress', count: 3 },
      { mark: 'waiting', count: 4 },
    ]);
    expect((await d.frame())[0]).toBe(
      '▶\uFE0E Todo: \u{F0A9E}  3  \u{F0159}  1  \u{F0133}  2  \u{F0130}  4',
    );
    expect(d.fg(0, 8)).toEqual(feedback.warning.base);
    d.destroy();
  });

  test('moves the mark of the work in progress', async () => {
    const d = await drawTally(() => [{ mark: 'in-progress', count: 3 }]);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:                   \u{F0A9E}  3');
    await d.advance(100);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:                   \u{F0A9F}  3');
    d.destroy();
  });

  test('shows the same frame as a moving mark in a different Sidebar plugin', async () => {
    const agents: StubPlugin = {
      id: 'agents',
      title: 'Agents',
      render: (): JSX.Element => <Mark mark="in-progress" />,
    };
    const d = await drawSidebar([withTally(() => [{ mark: 'in-progress', count: 3 }]), agents], {
      folded: () => ({ todo: true }),
    });
    await d.frame();
    await d.advance(300);
    const rows = await d.frame();
    expect(rows[0]).toBe('▶\uFE0E Todo:                   \u{F0AA1}  3');
    expect(rows[4]).toBe('  \u{F0AA1}');
    d.destroy();
  });

  test('hides an item with a count of 0, and a hidden item requests no frames', async () => {
    const d = await drawTally(() => [
      { mark: 'in-progress', count: 0 },
      { mark: 'done', count: 2 },
      { mark: 'failed', count: 0 },
    ]);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:                   \u{F0133}  2');
    expect(await d.advance(500)).toBe(0);
    d.destroy();
  });

  test('draws a mark with no count and a text with no mark', async () => {
    const d = await drawTally(() => [
      { text: '2/5', color: accent },
      { mark: 'failed' },
      { mark: 'in-progress' },
    ]);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:              \u{F0A9E}  2/5  \u{F0159}');
    expect([21, 24, 29].map((column) => d.fg(0, column))).toEqual([
      feedback.warning.base,
      accent,
      feedback.error.base,
    ]);
    d.destroy();
  });

  test('draws a string in the muted color', async () => {
    const d = await drawTally(() => ['2/5', { mark: 'failed' }]);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:                 2/5  \u{F0159}');
    expect([d.fg(0, 24), d.fg(0, 29)]).toEqual([theme.text.muted, feedback.error.base]);
    d.destroy();
  });

  test('draws a glyph of the Sidebar plugin and its count in the color of the glyph', async () => {
    const d = await drawTally(() => [{ mark: { glyph: '@', color: accent }, count: 7 }]);
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:                   @  7');
    expect([d.fg(0, 26), d.fg(0, 29)]).toEqual([accent, accent]);
    d.destroy();
  });

  // The 2 items have 10 columns. The title and the space after it have 8 columns.
  test.each([
    ['2 columns in each gap when the items fit', 18, '▶\uFE0E Todo: \u{F0133}  2  \u{F0159}  1'],
    [
      '1 column in each gap when the items do not fit',
      17,
      '▶\uFE0E Todo:   \u{F0133} 2 \u{F0159} 1',
    ],
  ])('leaves %s', async (_case, width, row) => {
    const d = await drawTally(
      () => [
        { mark: 'done', count: 2 },
        { mark: 'failed', count: 1 },
      ],
      width,
    );
    expect((await d.frame())[0]).toBe(row);
    d.destroy();
  });

  test.each([
    ['wide', 30, '▶\uFE0E Todo:             \u{F0133}  2  \u{F0159}  1'],
    ['narrow', 17, '▶\uFE0E Todo:   \u{F0133} 2 \u{F0159} 1'],
  ])('changes with the counts in a %s row', async (_case, width, row) => {
    const [failed, setFailed] = createSignal(0);
    const d = await drawTally(
      () => [
        { mark: 'done', count: 2 },
        { mark: 'failed', count: failed() },
      ],
      width,
    );
    expect((await d.frame())[0]).toBe(`▶\uFE0E Todo:${' '.repeat(width - 11)}\u{F0133}  2`);
    setFailed(1);
    expect((await d.frame())[0]).toBe(row);
    setFailed(0);
    expect((await d.frame())[0]).toBe(`▶\uFE0E Todo:${' '.repeat(width - 11)}\u{F0133}  2`);
    d.destroy();
  });
});
