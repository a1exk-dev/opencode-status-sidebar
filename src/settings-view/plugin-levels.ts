import type { SettingsEditor } from '../settings/settings.ts';
import { HINTS } from './keys.ts';
import type { Level, OpenLevel } from './level.ts';
import type { Row } from './row.ts';
import { levelValue, resetNote, settingRow, valueText } from './row.ts';

// The part of the settings that the level `Plugins` changes.
export type PluginsEditor = Pick<SettingsEditor, 'plugins' | 'sequence'>;

type PluginEditor = SettingsEditor['plugins'][number];

// The settings of 1 Sidebar plugin. Its on and off is only in the level `Plugins`.
const pluginLevel = ({ title, startState, own }: PluginEditor): Level => {
  const rows = [startState, ...own].map((editor) => settingRow(editor.label, editor));
  return {
    title,
    rows: () => rows,
    keys: [HINTS.select, HINTS.change, HINTS.reset, HINTS.back],
  };
};

const pluginRow = (
  plugin: PluginEditor,
  sequence: Pick<SettingsEditor['sequence'], 'move'>,
  open: OpenLevel,
): Row => {
  const { id, title, enabled, startState, own } = plugin;
  return {
    id,
    label: title,
    help: () => 'enter opens the settings of this Sidebar plugin.',
    value: () => levelValue(valueText(startState.value())),
    enter: () => {
      open(pluginLevel(plugin));
    },
    toggle: {
      isOn: () => enabled.value() === true,
      run: () => {
        enabled.step(1);
      },
    },
    move: (direction) => {
      sequence.move(id, direction);
    },
    // The mark is for all settings of the Sidebar plugin, but the reset is only for its on and off.
    change: {
      changed: () => [enabled, startState, ...own].some(({ changed }) => changed()),
      note: () => (enabled.changed() ? resetNote(enabled) : 'enter shows the changed settings'),
      reset: enabled.reset,
    },
  };
};

// The Sidebar plugins in their sequence.
export function pluginsLevel(edit: PluginsEditor, open: OpenLevel): Level {
  // A change of the sequence must not make a new row.
  const rows = new Map(
    edit.plugins.map((plugin) => [plugin.id, pluginRow(plugin, edit.sequence, open)]),
  );
  return {
    title: 'Plugins',
    rows: () => edit.plugins.flatMap(({ id }) => rows.get(id) ?? []),
    keys: [HINTS.select, HINTS.settings, HINTS.toggle, HINTS.move, HINTS.back],
  };
}
