import type { JSX } from '@opentui/solid';
import { expect, test } from 'vitest';
import { Percentage } from '../src/parts/percentage.tsx';
import { body, drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const { success, warning, error } = theme.text.feedback;

test.each([
  [49, success.base],
  [50, warning.base],
  [84, warning.base],
  [85, error.base],
])('draws %i%% in the color of its level', async (value, color) => {
  const d = await drawSidebar([
    {
      id: 'context',
      title: 'Context',
      render: body('tokens'),
      count: (): JSX.Element => <Percentage value={value} />,
    },
  ]);
  expect((await d.frame())[0]).toBe(`▼ Context:                 ${value}%`);
  expect(d.fg(0, 27)).toEqual(color);
  d.destroy();
});
