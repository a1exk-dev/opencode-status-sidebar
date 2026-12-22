import type { Plugin } from '@opencode/plugin/tui';
import type { SidebarTheme } from './theme.ts';

type Context = Plugin.Context;
type Session = NonNullable<ReturnType<Context['data']['session']['get']>>;

type EventType = Parameters<Context['data']['on']>[0];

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
  readonly data: {
    // Calls the handler after each event of the type, from each folder and each session. Gives the function that stops it.
    readonly on: (type: EventType, handler: (event: HostEvent) => void) => () => void;
    readonly session: {
      readonly get: (sessionID: string) => Pick<Session, 'location'> | undefined;
    };
  };
  readonly client: { readonly location: Pick<Context['client']['location'], 'get'> };
};

// The members that all events of opencode have.
type HostEvent = { readonly type: EventType; readonly location?: { readonly directory: string } };

// One claim of a host slot, for example `{ replace: 'sidebar.footer', render }`.
export type SlotClaim = Parameters<Host['ui']['slot']>[0];
