import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import type { Folded } from '../src/sidebar/rows.ts';
import { body, drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const accent = theme.hue.accent[500];

const next: SidebarPlugin = { id: 'next', title: 'Next', render: body('next row') };

// A Sidebar plugin with the same content at the right of its title row when expanded and when folded.
const withRight = (right: () => JSX.Element): SidebarPlugin => ({
  id: 'todo',
  title: 'Todo',
  render: body('task row'),
  count: right,
  summary: right,
});

function Count(): JSX.Element {
  return '2/5';
}

function Broken(): JSX.Element {
  throw new Error('no data');
}

describe('the right side of a title row', () => {
  test.each([
    ['expanded', {}, '▼ Todo:                    2/5'],
    ['folded', { todo: true }, '▶\uFE0E Todo:                    2/5'],
  ])('draws a string in the muted color when %s', async (_state, folded: Folded, row) => {
    const d = await drawSidebar([withRight(() => '2/5')], { folded: () => folded });
    expect((await d.frame())[0]).toBe(row);
    expect(d.fg(0, 27)).toEqual(theme.text.muted);
    d.destroy();
  });

  test.each([
    ['expanded', {}, '▼ Todo:                    2/5'],
    ['folded', { todo: true }, '▶\uFE0E Todo:                    2/5'],
  ])('draws an element with its own color when %s', async (_state, folded: Folded, row) => {
    const d = await drawSidebar([withRight((): JSX.Element => <text fg={accent}>2/5</text>)], {
      folded: () => folded,
    });
    expect((await d.frame())[0]).toBe(row);
    expect(d.fg(0, 27)).toEqual(accent);
    d.destroy();
  });

  test('draws the text of a component that returns a string in the muted color', async () => {
    const d = await drawSidebar([withRight((): JSX.Element => <Count />)]);
    expect((await d.frame())[0]).toBe('▼ Todo:                    2/5');
    expect(d.fg(0, 27)).toEqual(theme.text.muted);
    d.destroy();
  });

  test('draws the new content when a signal changes', async () => {
    const [done, setDone] = createSignal(2);
    const d = await drawSidebar([withRight(() => `${done()}/5`)]);
    expect((await d.frame())[0]).toBe('▼ Todo:                    2/5');
    setDone(3);
    expect((await d.frame())[0]).toBe('▼ Todo:                    3/5');
    d.destroy();
  });

  test.each([
    ['an empty string', withRight(() => '')],
    ['no function', { id: 'todo', title: 'Todo', render: body('task row') }],
  ])('draws an empty right side for %s', async (_case, plugin: SidebarPlugin) => {
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await drawSidebar([plugin], { folded });
    expect((await d.frame())[0]).toBe('▼ Todo:');
    setFolded({ todo: true });
    expect((await d.frame())[0]).toBe('▶\uFE0E Todo:');
    d.destroy();
  });

  test('draws the error of a count whose element throws, and the next Sidebar plugin still draws', async () => {
    const d = await drawSidebar([withRight((): JSX.Element => <Broken />), next]);
    expect(await d.frame()).toEqual([
      '▼ Todo:',
      '',
      '  Error: no data',
      '',
      '──────────────────────────────',
      '▼ Next:',
      '',
      '  next row',
    ]);
    d.destroy();
  });

  test('draws the error of a summary whose element throws, and the next Sidebar plugin still draws', async () => {
    const [folded, setFolded] = createSignal<Folded>({ todo: true });
    const d = await drawSidebar([withRight((): JSX.Element => <Broken />), next], { folded });
    expect(await d.frame()).toEqual([
      '▶\uFE0E Todo:                  Error',
      '──────────────────────────────',
      '▼ Next:',
      '',
      '  next row',
    ]);
    setFolded({});
    expect((await d.frame()).slice(0, 3)).toEqual(['▼ Todo:', '', '  Error: no data']);
    d.destroy();
  });

  test('folds and expands on a left click on an element', async () => {
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await drawSidebar([withRight((): JSX.Element => <text fg={accent}>2/5</text>)], {
      folded,
      onToggle: (id, value) => setFolded({ [id]: value }),
    });
    await d.frame();
    await d.click(28, 0);
    expect(await d.frame()).toEqual(['▶\uFE0E Todo:                    2/5']);
    await d.click(28, 0);
    expect((await d.frame())[0]).toBe('▼ Todo:                    2/5');
    d.destroy();
  });
});
