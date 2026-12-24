import { choiceSetting, toggleSetting } from './setting.ts';

// "replace" hides the opencode sidebar items and the directory row. "append" keeps them.
export type SidebarMode = 'replace' | 'append';

// "last" is the saved fold state of all sessions. With the other values, each session family starts from the value.
export type StartState = 'last' | 'folded' | 'expanded';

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

// Each Sidebar plugin has these settings, by their names in `cli.json`. No Sidebar plugin declares them.
export const PLUGIN_SETTINGS = {
  enabled: toggleSetting({
    label: 'On',
    help: 'Shows this Sidebar plugin.',
    default: true,
  }),
  startState: choiceSetting<StartState>({
    label: 'Start state',
    help: 'The first fold state. last keeps your last click.',
    values: ['last', 'folded', 'expanded'],
    default: 'last',
  }),
};
