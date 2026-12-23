import { MouseButtons } from '@opentui/core/testing';
import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import { LongList } from '../src/parts/long-list.tsx';
import type { Folded } from '../src/sidebar/fold-state.ts';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const items = (count: number): Array<string> =>
  Array.from({ length: count }, (_item, index) => `item ${index + 1}`);

// A Sidebar plugin whose body is one list with a text for each item.
const withList = (each: () => ReadonlyArray<string>, limit?: number) => ({
  id: 'todo',
  title: 'Todo',
  render: (): JSX.Element => (
    <LongList each={each()} limit={limit}>
      {(item): JSX.Element => <text>{item}</text>}
    </LongList>
  ),
});

const MORE = '                        ↓ more';
const LESS = '                        ↑ less';
const rows = (count: number): Array<string> => items(count).map((item) => `  ${item}`);

describe('LongList', () => {
  test('draws 4 rows and no more row for 4 items', async () => {
    const d = await drawSidebar([withList(() => items(4))]);
    expect((await d.frame()).slice(2)).toEqual(rows(4));
    d.destroy();
  });

  test('draws 4 rows and a more row in the muted color for 5 items', async () => {
    const d = await drawSidebar([withList(() => items(5))]);
    expect((await d.frame()).slice(2)).toEqual([...rows(4), MORE]);
    expect(d.fg(6, 24)).toEqual(theme.text.muted);
    d.destroy();
  });

  test('opens the full list on a left click, closes it on a second click, and does not fold', async () => {
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await drawSidebar([withList(() => items(6))], {
      folded,
      onToggle: (id, next) => setFolded({ [id]: next }),
    });
    expect((await d.frame()).slice(2)).toEqual([...rows(4), MORE]);
    await d.click(26, 6);
    expect((await d.frame()).slice(2)).toEqual([...rows(6), LESS]);
    expect(d.fg(8, 24)).toEqual(theme.text.muted);
    await d.click(26, 8);
    expect(await d.frame()).toEqual(['▼ Todo:', '', ...rows(4), MORE]);
    d.destroy();
  });

  test('stays closed on a right click', async () => {
    const d = await drawSidebar([withList(() => items(6))]);
    await d.frame();
    await d.click(26, 6, MouseButtons.RIGHT);
    expect((await d.frame()).slice(2)).toEqual([...rows(4), MORE]);
    d.destroy();
  });

  test('uses the limit of the Sidebar plugin', async () => {
    const d = await drawSidebar([withList(() => items(3), 2)]);
    expect((await d.frame()).slice(2)).toEqual([...rows(2), MORE]);
    d.destroy();
  });

  test('draws all rows and no more row with no limit', async () => {
    const d = await drawSidebar([withList(() => items(9), Number.POSITIVE_INFINITY)]);
    expect((await d.frame()).slice(2)).toEqual(rows(9));
    d.destroy();
  });

  test('adds and removes the more row when the number of items changes', async () => {
    const [count, setCount] = createSignal(4);
    const d = await drawSidebar([withList(() => items(count()))]);
    expect((await d.frame()).slice(2)).toEqual(rows(4));
    setCount(5);
    expect((await d.frame()).slice(2)).toEqual([...rows(4), MORE]);
    setCount(3);
    expect((await d.frame()).slice(2)).toEqual(rows(3));
    d.destroy();
  });

  test('starts closed again after the user folds and expands the Sidebar plugin', async () => {
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await drawSidebar([withList(() => items(5))], { folded });
    await d.frame();
    await d.click(26, 6);
    expect((await d.frame()).slice(2)).toEqual([...rows(5), LESS]);
    setFolded({ todo: true });
    await d.frame();
    setFolded({});
    expect((await d.frame()).slice(2)).toEqual([...rows(4), MORE]);
    d.destroy();
  });
});
