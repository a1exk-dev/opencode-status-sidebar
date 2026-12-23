import type { SettingsEditor } from '../settings/settings.ts';
import type { Level } from './level.ts';
import { settingRow } from './row.ts';

export function topLevel(edit: SettingsEditor): Level {
  const rows = [settingRow('sidebar', edit.sidebar), settingRow('sidebarMode', edit.sidebarMode)];
  return {
    rows: () => rows,
    keys: [
      { key: '↑↓', action: 'select' },
      { key: 'enter/←→', action: 'change' },
      { key: 'r', action: 'reset' },
      { key: 'esc', action: 'close' },
    ],
  };
}
