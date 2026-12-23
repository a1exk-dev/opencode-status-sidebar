// All that an author of an External Sidebar plugin imports. The names, the props, and the types are public, so a change that
// breaks one of them is a breaking change of this Plugin.
export { registerSidebarPlugin } from './external/register.tsx';
export type { PublicInput, SidebarPlugin, SidebarPluginContent } from './plugins/plugin.ts';

export { ClickItem } from './parts/click-item.tsx';
export { ClosedList } from './parts/closed-list.tsx';
export { useTheme } from './parts/context.ts';
export type { Label } from './parts/label.ts';
export { ListRow } from './parts/list-row.tsx';
export { LongList } from './parts/long-list.tsx';
export type { OpenState } from './parts/long-list.tsx';
export { Mark, MARK_COLUMNS } from './parts/mark.tsx';
export type { Glyph, ItemMark, State } from './parts/mark.tsx';
export { Percentage } from './parts/percentage.tsx';
export { Tally } from './parts/tally.tsx';
export type { MarkItem, TallyItem } from './parts/tally.tsx';
export type { SidebarTheme } from './theme.ts';

export { rowLimitSetting } from './settings/row-limit.ts';
export type { RowLimit } from './settings/row-limit.ts';
export { choiceSetting, toggleSetting } from './settings/setting.ts';
export type {
  NoValues,
  OwnReaders,
  OwnSettings,
  OwnValues,
  Setting,
  SettingValue,
} from './settings/setting.ts';
