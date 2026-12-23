import type { SettingsEditor } from '../settings/settings.ts';
import { HINTS } from './keys.ts';
import type { Level, OpenLevel } from './level.ts';
import type { Row } from './row.ts';
import { levelValue, resetNote, settingRow, valueText } from './row.ts';

// The part of the settings that the level `Plugins` changes.
export type PluginsEditor = Pick<SettingsEditor, 'plugins' | 'sequence'>;

type PluginEditor = SettingsEditor['plugins'][number];

// The settings of 1 Sidebar plugin. Its on and off is only in the level `Plugins`.
const pluginLevel = ({ title, startState, own }: PluginEditor, isPresent: () => boolean): Level => {
  // An author can give 2 settings the same label, so the label cannot be the id of the row.
  const rows = [startState, ...own].map((editor, index) => settingRow(String(index), editor));
  return {
    title,
    rows: () => rows,
    keys: [HINTS.select, HINTS.change, HINTS.reset, HINTS.back],
    isPresent,
  };
};

// Only the id of an External Sidebar plugin has a dot. The user needs this id for `cli.json`.
const helpText = (id: string): string =>
  id.includes('.')
    ? `${id}. enter opens its settings.`
    : 'enter opens the settings of this Sidebar plugin.';

const pluginRow = (plugin: PluginEditor, edit: PluginsEditor, open: OpenLevel): Row => {
  const { id, title, enabled, startState, own } = plugin;
  return {
    id,
    label: title,
    help: () => helpText(id),
    value: () => levelValue(valueText(startState.value())),
    enter: () => {
      // A hot reload gives a new object for the same id, and the editors of the old object are then out of date.
      open(pluginLevel(plugin, () => edit.plugins.includes(plugin)));
    },
    toggle: {
      isOn: () => enabled.value() === true,
      run: () => {
        enabled.step(1);
      },
    },
    move: (direction) => {
      edit.sequence.move(id, direction);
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
  // A move, or a change of a different Sidebar plugin, must not make a new row.
  const rows = new WeakMap<PluginEditor, Row>();
  const rowOf = (plugin: PluginEditor): Row => {
    const row = rows.get(plugin) ?? pluginRow(plugin, edit, open);
    rows.set(plugin, row);
    return row;
  };
  return {
    title: 'Plugins',
    rows: () => edit.plugins.map(rowOf),
    keys: [HINTS.select, HINTS.settings, HINTS.toggle, HINTS.move, HINTS.back],
  };
}
