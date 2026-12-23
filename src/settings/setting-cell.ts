import type { Json } from './options.ts';
import type { SavedValue, SavedValueEditor } from './saved-value.ts';
import { createSavedValue } from './saved-value.ts';
import type { Setting, SettingValue } from './setting.ts';
import { correctValue, stepFrom } from './setting.ts';
import type { SettingsStore } from './settings-store.ts';

// Changes one setting. Each change saves only this setting.
export type SettingEditor = Pick<Setting, 'label' | 'help'> &
  SavedValueEditor<SettingValue> & {
    readonly value: () => SettingValue;
    readonly step: (direction: 1 | -1) => void;
  };

export type SettingCell<Value extends SettingValue> = Pick<
  SavedValue<Value>,
  'read' | 'warning'
> & {
  readonly editor: SettingEditor;
};

// Gives the value and the editor of one setting. `name` is the name in the store and in a warning.
export function createSettingCell<Value extends SettingValue>(
  setting: Setting<Value>,
  { name, option, store }: { name: string; option: Json | undefined; store: SettingsStore },
): SettingCell<Value> {
  const { read, change, editor, warning } = createSavedValue({
    name,
    option,
    store,
    correct: (value) => correctValue(setting, value),
    defaultValue: setting.default,
    expected: setting.expected,
  });
  return {
    read,
    editor: {
      ...editor,
      label: setting.label,
      help: setting.help,
      value: read,
      step: (direction) => {
        change((value) => stepFrom(setting, value, direction));
      },
    },
    warning,
  };
}
