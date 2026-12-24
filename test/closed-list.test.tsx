import type { JSX } from '@opentui/solid';
import { expect, test } from 'vitest';
import { ClosedList } from '../src/parts/closed-list.tsx';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const { muted, feedback } = theme.text;

test.each([
  ['a string', '2 ended', [muted, muted]],
  [
    'a text with a color',
    { text: '2 ended', color: feedback.error.base },
    [feedback.error.base, feedback.error.base],
  ],
  [
    'a list of both',
    ['2', { text: ' ended', color: feedback.error.base }],
    [muted, feedback.error.base],
  ],
])('ClosedList draws %s', async (_case, text, colors) => {
  const d = await drawSidebar([
    {
      id: 'agents',
      title: 'Agents',
      render: (): JSX.Element => (
        <ClosedList text={text} each={['a', 'b']} idOf={(item) => item} limit={4}>
          {(item): JSX.Element => <text>{item()}</text>}
        </ClosedList>
      ),
    },
  ]);
  expect((await d.frame())[3]).toBe('  2 ended                    +');
  expect([d.fg(3, 2), d.fg(3, 4)]).toEqual(colors);
  await d.click(4, 3);
  expect((await d.frame()).slice(3)).toEqual(['  2 ended                    −', '  a', '  b']);
  d.destroy();
});
