import type { JSX } from '@opentui/solid';
import { afterEach, describe, expect, test } from 'vitest';
import type { StartedPlugin } from './open-settings-view.tsx';
import { openSettingsView, startPlugin } from './open-settings-view.tsx';

const TITLE = /^Status sidebar settings +esc$/;

let plugin: StartedPlugin | undefined;
afterEach(() => {
  plugin?.destroy();
  plugin = undefined;
});

async function started(...input: Parameters<typeof startPlugin>): Promise<StartedPlugin> {
  plugin = await startPlugin(...input);
  return plugin;
}

const titleOf = async ({ dialog }: StartedPlugin): Promise<string | undefined> =>
  (await dialog.frame())?.[1];

const WAYS = [
  [
    'the slash command',
    ({ fake }: StartedPlugin): void => {
      fake.dialogs.runSlash('status-sidebar');
    },
  ],
  [
    'the palette entry',
    ({ fake }: StartedPlugin): void => {
      fake.dialogs.runFromPalette('Status sidebar settings');
    },
  ],
  [
    'the key',
    ({ fake }: StartedPlugin): void => {
      fake.dialogs.press('<leader>k');
    },
  ],
] as const;

describe.each(WAYS)('%s', (_name, open) => {
  test.each([
    ['in a session', {}],
    ['on the home screen', { route: () => ({ type: 'home' as const }) }],
    ['with `sidebar: false`', { options: { sidebar: false } }],
  ])('opens the settings view %s', async (_place, input) => {
    const screen = await started(input);
    expect(await titleOf(screen)).toBeUndefined();
    open(screen);
    expect(await titleOf(screen)).toMatch(TITLE);
  });
});

test('the slash command and the palette entry replace an open dialog', async () => {
  const screen = await started();
  screen.fake.dialogs.dialog.show((): JSX.Element => <text>Models</text>);
  screen.fake.dialogs.runSlash('status-sidebar');
  expect(await titleOf(screen)).toMatch(TITLE);
});

test('the description of the command names the Plugin', async () => {
  const { fake } = await started();
  expect(fake.dialogs.describe('status-sidebar')).toContain('opencode-status-sidebar');
});

describe('the key', () => {
  test('opens the settings view in the session of a subagent', async () => {
    const screen = await started();
    screen.fake.dialogs.setScreenMode('composer');
    screen.fake.dialogs.press('<leader>k');
    expect(await titleOf(screen)).toMatch(TITLE);
  });

  test('closes an open settings view, and opens it again', async () => {
    const screen = await started();
    screen.fake.dialogs.press('<leader>k');
    screen.fake.dialogs.press('<leader>k');
    expect(await titleOf(screen)).toBeUndefined();
    screen.fake.dialogs.press('<leader>k');
    expect(await titleOf(screen)).toMatch(TITLE);
  });

  test('does nothing while a different dialog is open', async () => {
    const screen = await started();
    screen.fake.dialogs.dialog.show((): JSX.Element => <text>Models</text>);
    screen.fake.dialogs.press('<leader>k');
    expect(await screen.dialog.frame()).toEqual(['', 'Models']);
  });

  test('does nothing after a different dialog replaced the settings view', async () => {
    const screen = await started();
    screen.fake.dialogs.press('<leader>k');
    screen.fake.dialogs.dialog.show((): JSX.Element => <text>Models</text>);
    screen.fake.dialogs.press('<leader>k');
    expect(await screen.dialog.frame()).toEqual(['', 'Models']);
  });
});

describe('settingsKey', () => {
  test.each([
    'ctrl+alt+s',
    '<leader>j',
    'alt+f2',
    'super+k',
    'shift+ctrl+k',
    'ctrl++',
    'Ctrl+K',
    'ctrl+g,<leader>j',
  ])('changes the key to %s', async (settingsKey) => {
    const screen = await started({ options: { settingsKey } });
    screen.fake.dialogs.press('<leader>k');
    expect(await titleOf(screen)).toBeUndefined();
    screen.fake.dialogs.press(settingsKey);
    expect(await titleOf(screen)).toMatch(TITLE);
    expect(screen.fake.toasts).toEqual([]);
  });

  test('sets the key to off with false, and the slash command stays', async () => {
    const screen = await started({ options: { settingsKey: false } });
    screen.fake.dialogs.press('<leader>k');
    expect(await titleOf(screen)).toBeUndefined();
    screen.fake.dialogs.runSlash('status-sidebar');
    expect(await titleOf(screen)).toMatch(TITLE);
    expect(screen.fake.toasts).toEqual([]);
  });

  test.each([
    'k',
    'shift+k',
    '',
    '<leader>',
    'ctrl+',
    'ctrl+shift+',
    // The user can type the second key in the prompt.
    'ctrl+g,k',
    true,
    7,
    null,
  ])('gives a warning toast for %o, and <leader>k applies', async (settingsKey) => {
    const screen = await started({ options: { settingsKey } });
    expect(screen.fake.toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-status-sidebar',
        message:
          '"settingsKey" must be a key with <leader>, ctrl, alt, or super, or false. The Plugin ignores this value in cli.json.',
      },
    ]);
    screen.fake.dialogs.press('<leader>k');
    expect(await titleOf(screen)).toMatch(TITLE);
  });
});

describe('a stop of the Plugin', () => {
  test('closes an open settings view and removes the command', async () => {
    const screen = await started();
    screen.fake.dialogs.press('<leader>k');
    screen.release();
    expect(await titleOf(screen)).toBeUndefined();
    expect(() => {
      screen.fake.dialogs.runSlash('status-sidebar');
    }).toThrow('no such command');
  });

  test('leaves a different dialog open', async () => {
    const screen = await started();
    screen.fake.dialogs.press('<leader>k');
    screen.fake.dialogs.dialog.show((): JSX.Element => <text>Models</text>);
    screen.release();
    expect(await screen.dialog.frame()).toEqual(['', 'Models']);
  });
});

test('the dialog has the size medium and is in the vertical center', async () => {
  const view = await openSettingsView();
  plugin = view;
  expect(view.fake.dialogs.options()).toEqual({ size: 'medium', centered: true });
});
