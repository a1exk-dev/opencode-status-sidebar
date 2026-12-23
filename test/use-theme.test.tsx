import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { useTheme } from '../src/parts/context.ts';
import { drawSidebar } from './draw-sidebar.tsx';
import { dialogTheme, theme } from './render.ts';

function Body(): JSX.Element {
  const colors = useTheme();
  return <text fg={colors.text.muted}>no cities yet</text>;
}

test('useTheme gives the new color after a change of the theme', async () => {
  const [current, setCurrent] = createSignal(theme);
  const d = await drawSidebar([{ id: 'mcp', title: 'MCP', render: (): JSX.Element => <Body /> }], {
    theme: current,
  });
  await d.frame();
  expect(d.fg(2, 2)).toEqual(theme.text.muted);
  setCurrent(dialogTheme);
  await d.frame();
  expect(d.fg(2, 2)).toEqual(dialogTheme.text.muted);
  d.destroy();
});
