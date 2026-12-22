import type { JSX } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
import { describe, expect, test } from 'vitest';
import { ListRow } from '../src/parts/list-row.tsx';
import type { State } from '../src/parts/mark.tsx';
import { Mark } from '../src/parts/mark.tsx';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import type { Folded } from '../src/sidebar/rows.ts';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const warning = theme.text.feedback.warning.base;

// The 8 frames of a moving mark, in their sequence.
const FRAMES = [
  '\u{F0A9E}',
  '\u{F0A9F}',
  '\u{F0AA0}',
  '\u{F0AA1}',
  '\u{F0AA2}',
  '\u{F0AA3}',
  '\u{F0AA4}',
  '\u{F0AA5}',
];

const FRAME_MS = 100;

// The frame that a mark shows when the animations are off.
const STILL = '\u{F0AA3}';

const row = (): JSX.Element => (
  <ListRow mark="in-progress" name={{ text: 'name', color: theme.text.base }} />
);

const working: SidebarPlugin = { id: 'todo', title: 'Todo', render: row };

const animationsOff = (): boolean => false;

describe('the moving mark', () => {
  test('goes through its 8 frames in the warning color, one frame each 100 ms', async () => {
    const d = await drawSidebar([working]);
    const rows = [(await d.frame())[2]];
    for (let step = 0; step < FRAMES.length; step += 1) {
      await d.advance(FRAME_MS);
      rows.push((await d.frame())[2]);
    }
    expect(rows).toEqual([...FRAMES, FRAMES[0]].map((glyph) => `  ${glyph}  name`));
    expect(d.fg(2, 2)).toEqual(warning);
    d.destroy();
  });

  test('shows the same frame in a folded title row and in a row that starts later', async () => {
    const [started, setStarted] = createSignal(false);
    const agents: SidebarPlugin = {
      id: 'agents',
      title: 'Agents',
      render: (): JSX.Element => <Show when={started()}>{row()}</Show>,
    };
    const folded: SidebarPlugin = {
      ...working,
      summary: (): JSX.Element => <Mark mark="in-progress" />,
    };
    const d = await drawSidebar([folded, agents], () => ({ todo: true }));
    await d.frame();
    await d.advance(3 * FRAME_MS);
    setStarted(true);
    const start = await d.frame();
    expect(start[0]).toContain(FRAMES[3]);
    expect(start[4]).toBe(`  ${FRAMES[3]}  name`);
    await d.advance(FRAME_MS);
    const next = await d.frame();
    expect(next[0]).toContain(FRAMES[4]);
    expect(next[4]).toBe(`  ${FRAMES[4]}  name`);
    d.destroy();
  });

  test('shows U+F0AA3 and does not change with the animations off', async () => {
    const d = await drawSidebar([working], undefined, undefined, animationsOff);
    expect((await d.frame())[2]).toBe(`  ${STILL}  name`);
    await d.advance(3 * FRAME_MS);
    expect((await d.frame())[2]).toBe(`  ${STILL}  name`);
    expect(d.fg(2, 2)).toEqual(warning);
    d.destroy();
  });

  test('stops and starts when the animation setting changes', async () => {
    const [animations, setAnimations] = createSignal(true);
    const d = await drawSidebar([working], undefined, undefined, animations);
    await d.frame();
    await d.advance(FRAME_MS);
    expect((await d.frame())[2]).toBe(`  ${FRAMES[1]}  name`);
    setAnimations(false);
    expect((await d.frame())[2]).toBe(`  ${STILL}  name`);
    expect(await d.advance(3 * FRAME_MS)).toBe(0);
    setAnimations(true);
    await d.frame();
    await d.advance(FRAME_MS);
    expect((await d.frame())[2]).toBe(`  ${FRAMES[2]}  name`);
    d.destroy();
  });

  test('requests frames only while a moving mark shows', async () => {
    const [state, setState] = createSignal<State>('waiting');
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await drawSidebar(
      [{ ...working, render: (): JSX.Element => <Mark mark={state()} /> }],
      folded,
    );
    // Draws the change, then gives the number of frames in 5 frame times.
    const frames = async (): Promise<number> => {
      await d.frame();
      return await d.advance(5 * FRAME_MS);
    };
    expect(await frames()).toBe(0);
    setState('in-progress');
    expect(await frames()).toBeGreaterThan(0);
    setFolded({ todo: true });
    expect(await frames()).toBe(0);
    setFolded({});
    expect(await frames()).toBeGreaterThan(0);
    setState('done');
    expect(await frames()).toBe(0);
    d.destroy();
  });

  test('requests no frames with the animations off', async () => {
    const d = await drawSidebar([working], undefined, undefined, animationsOff);
    await d.frame();
    expect(await d.advance(5 * FRAME_MS)).toBe(0);
    d.destroy();
  });
});
