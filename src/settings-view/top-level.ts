import type { SettingsEditor } from '../settings/settings.ts';
import type { Level, OpenLevel } from './level.ts';
import { pluginsLevel } from './plugin-levels.ts';
import type { Row } from './row.ts';
import { opensLevel, settingRow } from './row.ts';

const pluginsRow = (edit: Pick<SettingsEditor, 'plugins'>, open: OpenLevel): Row => ({
  id: 'plugins',
  label: 'Sidebar plugins',
  help: () => 'On and off, and the settings of each one.',
  value: () => {
    const { plugins } = edit;
    const on = plugins.filter(({ enabled }) => enabled.value() === true);
    return opensLevel(`${on.length}/${plugins.length}`);
  },
  enter: () => {
    open(pluginsLevel(edit, open));
  },
});

export function topLevel(edit: SettingsEditor, open: OpenLevel): Level {
  const rows = [
    pluginsRow(edit, open),
    settingRow('sidebar', edit.sidebar),
    settingRow('sidebarMode', edit.sidebarMode),
  ];
  return {
    title: 'Status sidebar settings',
    rows: () => rows,
    keys: [
      { key: '↑↓', action: 'select' },
      { key: 'enter/←→', action: 'open/change' },
      { key: 'r', action: 'reset' },
      { key: 'esc', action: 'close' },
    ],
  };
}
