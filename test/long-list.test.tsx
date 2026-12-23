import { MouseButtons } from '@opentui/core/testing';
import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import { LongList } from '../src/parts/long-list.tsx';
import type { RowLimit } from '../src/settings/row-limit.ts';
import type { Folded } from '../src/sidebar/fold-state.ts';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const items = (count: number): Array<string> =>
  Array.from({ length: count }, (_item, index) => `item ${index + 1}`);

// A Sidebar plugin whose body is one list with a text for each item.
const withList = (each: () => ReadonlyArray<string>, limit: RowLimit = 4) => ({
  id: 'todo',
  title: 'Todo',
  render: (): JSX.Element => (
    <LongList each={each()} idOf={(item) => item} limit={limit}>
      {(item): JSX.Element => <text>{item()}</text>}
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

  test.each([
    [1, [...rows(1), MORE]],
    [8, [...rows(8), MORE]],
    ['all', rows(9)],
  ] as const)('draws the rows of 9 items with the limit %s', async (limit, drawn) => {
    const d = await drawSidebar([withList(() => items(9), limit)]);
    expect((await d.frame()).slice(2)).toEqual(drawn);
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

  test('keeps each row and its own state when new objects have the same ids', async () => {
    type City = { readonly id: string; readonly temperature: number };
    const [cities, setCities] = createSignal<ReadonlyArray<City>>([
      { id: 'oslo', temperature: 3 },
      { id: 'lima', temperature: 19 },
    ]);
    // Each click on a row counts in the row itself.
    function CityRow(props: { readonly city: City }): JSX.Element {
      const [clicks, setClicks] = createSignal(0);
      return (
        <text onMouseDown={() => setClicks(clicks() + 1)}>
          {`${props.city.id} ${props.city.temperature} ${clicks()}`}
        </text>
      );
    }
    const d = await drawSidebar([
      {
        id: 'todo',
        title: 'Todo',
        render: (): JSX.Element => (
          <LongList each={cities()} idOf={({ id }) => id} limit={4}>
            {(city): JSX.Element => <CityRow city={city()} />}
          </LongList>
        ),
      },
    ]);
    await d.frame();
    await d.click(4, 2);
    expect((await d.frame()).slice(2)).toEqual(['  oslo 3 1', '  lima 19 0']);
    setCities([
      { id: 'rome', temperature: 12 },
      { id: 'lima', temperature: 20 },
      { id: 'oslo', temperature: 4 },
    ]);
    expect((await d.frame()).slice(2)).toEqual(['  rome 12 0', '  lima 20 0', '  oslo 4 1']);
    setCities([{ id: 'oslo', temperature: 5 }]);
    expect((await d.frame()).slice(2)).toEqual(['  oslo 5 1']);
    d.destroy();
  });
});
