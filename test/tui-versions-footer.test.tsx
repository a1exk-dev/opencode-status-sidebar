import { RGBA } from '@opentui/core';
import { MouseButtons } from '@opentui/core/testing';
import { createSignal } from 'solid-js';
import { afterEach, describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { GEAR } from './glyphs.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

// The dialog covers the middle of this terminal, so the versions footer at the top left stays visible.
const TERMINAL = { width: 160, height: 40 };

// opencode gives the versions footer 38 columns.
const WIDTH = 38;

// The position of the gear in 38 columns.
const GEAR_X = 37;
const GEAR_Y = 1;

const OPENCODE = 'opencode: 2.5.1';
const STATUS_SIDEBAR = `status-sidebar: ${pkg.version}, inherit`;
const ONE_ROW = `${OPENCODE} │ ${STATUS_SIDEBAR} ${GEAR}`;

let screen: Screen | undefined;
afterEach(() => {
  screen?.destroy();
  screen = undefined;
});

async function openFooter(
  fake: ReturnType<typeof fakeHost> = fakeHost(),
  width = WIDTH,
): Promise<Screen> {
  screen = await openSidebar(fake, fakeGit().git, {
    slot: 'sidebar.footer',
    width,
    terminal: TERMINAL,
  });
  await screen.frame();
  return screen;
}

describe('the rows of the versions footer', () => {
  test('has 2 rows in the opencode sidebar, with the gear at the right edge of the second row', async () => {
    const footer = await openFooter();
    expect(await footer.frame()).toEqual([OPENCODE, `${STATUS_SIDEBAR.padEnd(GEAR_X)}${GEAR}`]);
  });

  test('has 1 row when the 2 versions and the gear are exactly as wide as the footer', async () => {
    const footer = await openFooter(fakeHost(), ONE_ROW.length);
    expect(await footer.frame()).toEqual([ONE_ROW]);
  });

  test('has 2 rows when only the 2 versions fit 1 row', async () => {
    const width = ONE_ROW.length - 1;
    const footer = await openFooter(fakeHost(), width);
    expect(await footer.frame()).toEqual([OPENCODE, `${STATUS_SIDEBAR.padEnd(width - 1)}${GEAR}`]);
  });

  test('cuts the version, not the gear, when the second row does not fit', async () => {
    const footer = await openFooter(fakeHost(), 20);
    expect((await footer.frame())[1]).toBe(`${STATUS_SIDEBAR.slice(0, 18)} ${GEAR}`);
  });

  test('draws in the new colors after a change of the opencode theme', async () => {
    const light = RGBA.fromHex('#111111');
    const [base, setBase] = createSignal(theme.text.base);
    const fake = fakeHost();
    const text = {
      ...fake.host.theme.text,
      get base() {
        return base();
      },
    };
    const host = { ...fake.host, theme: { ...fake.host.theme, text } };
    const footer = await openFooter({ ...fake, host });
    setBase(light);
    const [row = ''] = await footer.frame();
    expect(footer.fg(0, row.indexOf('2.5.1'))).toEqual(light);
  });
});

const titleOf = async ({ dialog }: Screen): Promise<string | undefined> =>
  (await dialog.frame())?.[1];

describe('the gear', () => {
  test('has the accent color only while the pointer is on it', async () => {
    const footer = await openFooter();
    const color = async (): Promise<RGBA | undefined> => {
      await footer.frame();
      return footer.fg(GEAR_Y, GEAR_X);
    };
    expect(await color()).toEqual(theme.text.muted);
    await footer.point(GEAR_X, GEAR_Y);
    expect(await color()).toEqual(theme.hue.accent[500]);
    await footer.point(GEAR_X - 1, GEAR_Y);
    expect(await color()).toEqual(theme.text.muted);
  });

  // The screen draws a frame before the button goes up. A dialog that opens too early closes again.
  test.each(['replace', 'append'])(
    'opens the settings view with a left click with `sidebarMode: "%s"`',
    async (sidebarMode) => {
      const footer = await openFooter(fakeHost({ options: { sidebarMode } }));
      await footer.slowClick(GEAR_X, GEAR_Y);
      expect(await titleOf(footer)).toMatch(/^Status sidebar settings +esc$/);
    },
  );

  test.each([
    ['right', MouseButtons.RIGHT],
    ['middle', MouseButtons.MIDDLE],
  ])('does nothing with a click of the %s button', async (_name, button) => {
    const footer = await openFooter();
    await footer.slowClick(GEAR_X, GEAR_Y, button);
    expect(await titleOf(footer)).toBeUndefined();
  });

  test.each([
    ['the opencode version', 12, 0],
    ['the opencode-status-sidebar version', 18, 1],
    ['the space before the gear', GEAR_X - 1, GEAR_Y],
    ['the space above the gear', GEAR_X, 0],
  ])('does nothing with a click on %s', async (_place, x, y) => {
    const footer = await openFooter();
    await footer.slowClick(x, y);
    expect(await titleOf(footer)).toBeUndefined();
  });
});
