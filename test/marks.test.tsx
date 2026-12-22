import type { JSX } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import { Mark } from '../src/parts/mark.tsx';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const { faint, feedback } = theme.text;
const accent = theme.hue.accent[500];

// A Sidebar plugin whose body is one row: the mark, then a name.
const withMark = (mark: () => JSX.Element) => ({
  id: 'todo',
  title: 'Todo',
  render: (): JSX.Element => (
    <box flexDirection="row">
      {mark()}
      <text>name</text>
    </box>
  ),
});

describe('Mark', () => {
  test.each([
    ['done', '\u{F0133}', feedback.success.base],
    ['waiting', '\u{F0130}', faint],
    ['failed', '\u{F0159}', feedback.error.base],
    ['off', '\u{F0377}', faint],
  ] as const)('draws the state %s with 2 spaces after its glyph', async (state, glyph, color) => {
    const d = await drawSidebar([withMark((): JSX.Element => <Mark mark={state} />)]);
    expect((await d.frame())[2]).toBe(`  ${glyph}  name`);
    expect(d.fg(2, 2)).toEqual(color);
    d.destroy();
  });

  test('draws the glyph and the color of a Sidebar plugin in the place of a state', async () => {
    const d = await drawSidebar([
      withMark((): JSX.Element => <Mark mark={{ glyph: '★', color: accent }} />),
    ]);
    expect((await d.frame())[2]).toBe('  ★  name');
    expect(d.fg(2, 2)).toEqual(accent);
    d.destroy();
  });

  test('draws in a folded title row', async () => {
    const d = await drawSidebar(
      [
        {
          ...withMark(() => ''),
          summary: (): JSX.Element => (
            <>
              <Mark mark="failed" />
              <text fg={feedback.error.base}>2</text>
            </>
          ),
        },
      ],
      { folded: () => ({ todo: true }) },
    );
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:                   \u{F0159}  2');
    expect(d.fg(0, 26)).toEqual(feedback.error.base);
    d.destroy();
  });
});
