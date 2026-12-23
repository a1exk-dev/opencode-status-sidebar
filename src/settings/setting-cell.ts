import type { Json } from './options.ts';
import { optionWarning } from './options.ts';
import type { Setting, SettingValue } from './setting.ts';
import { correctValue, stepFrom } from './setting.ts';
import type { SettingsStore } from './settings-store.ts';

// Changes one setting. Each change saves only this setting.
export type SettingEditor = Pick<Setting, 'label' | 'help'> & {
  readonly value: () => SettingValue;
  // Tells if the store has a value of the setting, also an incorrect one.
  readonly changed: () => boolean;
  // The value that applies with no saved value, and its place.
  readonly resetTo: { readonly value: SettingValue; readonly place: 'cli.json' | 'default' };
  readonly step: (direction: 1 | -1) => void;
  readonly reset: () => void;
};

export type SettingCell<Value extends SettingValue> = {
  readonly read: () => Value;
  readonly editor: SettingEditor;
  // The warning for an incorrect option.
  readonly warning: string | undefined;
};

// Finds the value of one setting: the saved value, then the `option` of `cli.json`, then the default. `name` is the name in the
// store and in a warning.
export function createSettingCell<Value extends SettingValue>(
  setting: Setting<Value>,
  { name, option, store }: { name: string; option: Json | undefined; store: SettingsStore },
): SettingCell<Value> {
  const fromFile = correctValue(setting, option);
  const base = fromFile ?? setting.default;
  const valueFor = (saved: Json | undefined): Value => correctValue(setting, saved) ?? base;
  const read = (): Value => valueFor(store.saved(name));
  return {
    read,
    editor: {
      label: setting.label,
      help: setting.help,
      value: read,
      changed: () => store.saved(name) !== undefined,
      resetTo: { value: base, place: fromFile === undefined ? 'default' : 'cli.json' },
      step: (direction) => {
        store.write((draft) => {
          const next = stepFrom(setting, valueFor(draft[name]), direction);
          if (next === base) {
            delete draft[name];
          } else {
            draft[name] = next;
          }
        });
      },
      reset: () => {
        store.write((draft) => {
          delete draft[name];
        });
      },
    },
    warning:
      option === undefined || fromFile !== undefined
        ? undefined
        : optionWarning(name, setting.expected),
  };
}
