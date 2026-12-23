import type { SettingsEditor } from '../settings/settings.ts';
import type { Level, OpenLevel } from './level.ts';
import type { Row } from './row.ts';
import { opensLevel, resetNote, settingRow, valueText } from './row.ts';

type PluginEditor = SettingsEditor['plugins'][number];

// The settings of 1 Sidebar plugin. Its on and off is only in the level `Plugins`.
const pluginLevel = ({ title, startState, own }: PluginEditor): Level => {
  const rows = [startState, ...own].map((editor) => settingRow(editor.label, editor));
  return {
    title,
    rows: () => rows,
    keys: [
      { key: '↑↓', action: 'select' },
      { key: 'enter/←→', action: 'change' },
      { key: 'r', action: 'reset' },
      { key: 'esc', action: 'back' },
    ],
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
    value: () => opensLevel(valueText(startState.value())),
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
export function pluginsLevel(
  edit: Pick<SettingsEditor, 'plugins' | 'sequence'>,
  open: OpenLevel,
): Level {
  // A change of the sequence must not make a new row.
  const rows = new Map(
    edit.plugins.map((plugin) => [plugin.id, pluginRow(plugin, edit.sequence, open)]),
  );
  return {
    title: 'Plugins',
    rows: () => edit.plugins.flatMap(({ id }) => rows.get(id) ?? []),
    keys: [
      { key: '↑↓', action: 'select' },
      { key: 'enter', action: 'settings' },
      { key: 'x', action: 'on/off' },
      { key: 'k/j', action: 'move' },
      { key: 'esc', action: 'back' },
    ],
  };
}
