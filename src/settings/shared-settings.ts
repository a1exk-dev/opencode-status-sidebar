import { choiceSetting, toggleSetting } from './setting.ts';

// "replace" hides the opencode sidebar items and the directory row. "append" keeps them.
export type SidebarMode = 'replace' | 'append';

export const SIDEBAR = toggleSetting({
  label: 'Sidebar',
  help: 'Shows the Sidebar of this Plugin.',
  default: true,
});

export const SIDEBAR_MODE = choiceSetting<SidebarMode>({
  label: 'Sidebar mode',
  help: 'append keeps the opencode sidebar items.',
  values: ['replace', 'append'],
  default: 'replace',
});

// Each Sidebar plugin has this setting. No Sidebar plugin declares it.
export const ENABLED = toggleSetting({
  label: 'On',
  help: 'Shows this Sidebar plugin.',
  default: true,
});
