import type { Plugin } from '@opencode/plugin/tui';
import type { SidebarTheme } from './sidebar/theme.ts';

type Context = Plugin.Context;

// The members of the Plugin Context that the Plugin uses. Only the entry `src/tui.tsx` reads the Plugin Context.
// It gives each module only the members that the module uses.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'>;
  readonly theme: SidebarTheme;
  readonly keymap: Pick<Context['keymap'], 'commands'>;
  readonly storage: Pick<Context['storage'], 'store'>;
};

// One claim of a host slot, for example `{ replace: 'sidebar.footer', render }`.
export type SlotClaim = Parameters<Host['ui']['slot']>[0];
