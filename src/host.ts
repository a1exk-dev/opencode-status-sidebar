import type { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { SectionsTheme } from './plugins/sidebar/sections.tsx';

type Context = Plugin.Context;

// The members of the Plugin Context that the Plugin uses. Only the entry `src/tui.tsx` reads the Plugin Context.
// It gives each module only the members that the module uses.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'> & {
    readonly router: Pick<Context['ui']['router'], 'current'>;
  };
  readonly data: Pick<Context['data'], 'on'> & {
    readonly session: { readonly message: Pick<Context['data']['session']['message'], 'list'> };
  };
  readonly keymap: Pick<Context['keymap'], 'shortcuts' | 'layer'>;
  readonly theme: SectionsTheme & {
    readonly text: {
      readonly faint: RGBA;
      readonly feedback: { readonly warning: { readonly base: RGBA } };
    };
  };
  readonly storage: Pick<Context['storage'], 'store'>;
};

// One claim of a host slot, for example `{ replace: 'sidebar.footer', render }`.
export type SlotClaim = Parameters<Host['ui']['slot']>[0];
