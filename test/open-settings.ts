import { createRoot } from 'solid-js';
import { onTestFinished } from 'vitest';
import type { RegisteredSidebarPlugin } from '../src/plugins/registry.ts';
import type { RawOptions } from '../src/settings/options.ts';
import type { SettingValue } from '../src/settings/setting.ts';
import { toggleSetting } from '../src/settings/setting.ts';
import type { SettingEditor, Settings } from '../src/settings/settings.ts';
import { createSettings } from '../src/settings/settings.ts';
import type { Stored, ToastOptions, Write } from './fakes.ts';
import { fakeStorage, fakeToast, settleWrites } from './fakes.ts';

// The ids of the Built-in Sidebar plugins in the default sequence.
export const BUILTIN_IDS = ['context', 'speed', 'todo', 'skills', 'mcp', 'agents'];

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

type AnyPlugin = typeof todo | typeof mcp | RegisteredSidebarPlugin;

type OpenedSettings = Settings<AnyPlugin> & {
  // The content of the store.
  readonly saved: () => object;
  readonly toasts: ReadonlyArray<ToastOptions>;
  // The warnings until now, in the sequence of their arrival.
  readonly warnings: ReadonlyArray<string>;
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
  // The Sidebar plugins in the default sequence. A function gives a list that changes.
  readonly plugins?: ReadonlyArray<AnyPlugin> | (() => ReadonlyArray<AnyPlugin>);
  readonly write?: Write;
} = {}): OpenedSettings {
  const stored: Stored = new Map([['settings', saved]]);
  const { toast, toasts } = fakeToast();
  const warnings: Array<string> = [];
  const settings = createRoot((stop) => {
    onTestFinished(stop);
    return createSettings({
      options,
      plugins: typeof plugins === 'function' ? plugins : () => plugins,
      storage: fakeStorage(stored, write),
      toast,
      warn: (message) => {
        warnings.push(message);
      },
    });
  });
  return { ...settings, saved: () => ({ ...stored.get('settings') }), toasts, warnings };
}

// Gives the own setting with the label.
export function ownEditor(
  { edit }: Pick<OpenedSettings, 'edit'>,
  id: string,
  label: string,
): SettingEditor {
  const editor = edit.plugins
    .find((plugin) => plugin.id === id)
    ?.own.find((own) => own.label === label);
  if (editor === undefined) {
    throw new Error(`${id} has no setting ${label}.`);
  }
  return editor;
}

// Steps to the next value and gives it after the write.
export async function step(editor: SettingEditor, direction: 1 | -1 = 1): Promise<SettingValue> {
  editor.step(direction);
  await settleWrites();
  return editor.value();
}
