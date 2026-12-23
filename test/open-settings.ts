import type { RawOptions } from '../src/settings/options.ts';
import type { SettingValue } from '../src/settings/setting.ts';
import { toggleSetting } from '../src/settings/setting.ts';
import type { SettingEditor, Settings } from '../src/settings/settings.ts';
import { createSettings } from '../src/settings/settings.ts';
import type { Stored, ToastOptions, Write } from './fakes.ts';
import { fakeStorage, fakeToast, settleWrites } from './fakes.ts';

// 2 Sidebar plugins that need no session. Only `mcp` has own settings.
export const todo = { id: 'todo', title: 'Todo', settings: {} };
export const mcp = {
  id: 'mcp',
  title: 'MCP',
  settings: {
    sound: toggleSetting({ label: 'Sound', help: 'Plays a sound.', default: false }),
    size: {
      label: 'Size',
      help: 'The size of the list.',
      values: [1, 2, 3, 'all'] as const,
      default: 2 as const,
      expected: '1, 2, 3, or "all"',
    },
  },
};

type FakePlugin = typeof todo | typeof mcp;

type OpenedSettings = Settings<FakePlugin> & {
  // The content of the store.
  readonly saved: () => object;
  readonly toasts: ReadonlyArray<ToastOptions>;
};

// Makes the settings with the options of `cli.json` and with the saved values.
export function openSettings({
  options = {},
  saved = {},
  plugins = [todo, mcp],
  write,
}: {
  readonly options?: RawOptions;
  readonly saved?: RawOptions;
  // The Sidebar plugins in the default sequence.
  readonly plugins?: ReadonlyArray<FakePlugin>;
  readonly write?: Write;
} = {}): OpenedSettings {
  const stored: Stored = new Map([['settings', saved]]);
  const { toast, toasts } = fakeToast();
  const settings = createSettings({
    options,
    plugins,
    storage: fakeStorage(stored, write),
    toast,
  });
  return { ...settings, saved: () => ({ ...stored.get('settings') }), toasts };
}

// Steps to the next value and gives it after the write.
export async function step(editor: SettingEditor, direction: 1 | -1 = 1): Promise<SettingValue> {
  editor.step(direction);
  await settleWrites();
  return editor.value();
}
