import type { Plugin } from '@opencode/plugin/tui';
import type { SidebarTheme } from './theme.ts';

type Context = Plugin.Context;
type Session = NonNullable<ReturnType<Context['data']['session']['get']>>;

type HostMessage = ReturnType<Context['data']['session']['message']['list']>[number];
type HostReply = Extract<HostMessage, { type: 'assistant' }>;
type HostModel = NonNullable<ReturnType<Context['data']['location']['model']['list']>>[number];

// A message of a session. A reply is one assistant message, and it has `tokens` only after it ends.
export type SessionMessage =
  | Pick<HostReply, 'type' | 'model' | 'tokens'>
  | Pick<Exclude<HostMessage, HostReply>, 'type'>;

// A model that opencode offers.
export type Model = Pick<HostModel, 'id' | 'providerID'> & {
  readonly limit: Pick<HostModel['limit'], 'context'>;
};

// A folder that has its own list of models.
type Location = { readonly directory: string };

type EventType = Parameters<Context['data']['on']>[0];

// The members of the Plugin Context that the Plugin uses. Only the entry `src/tui.tsx` reads the Plugin Context.
// It gives each module only the members that the module uses.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'> & {
    readonly model: Pick<Context['ui']['model'], 'current'>;
  };
  readonly theme: SidebarTheme;
  readonly keymap: Pick<Context['keymap'], 'commands'>;
  readonly storage: Pick<Context['storage'], 'store'>;
  readonly data: {
    // Calls the handler after each event of the type, from each folder and each session. Gives the function that stops it.
    readonly on: (type: EventType, handler: () => void) => () => void;
    readonly session: {
      readonly get: (sessionID: string) => Pick<Session, 'location'> | undefined;
      readonly message: { readonly list: (sessionID: string) => ReadonlyArray<SessionMessage> };
    };
    readonly location: {
      readonly model: {
        // Gives undefined when opencode does not have the list of the location. `sync` then loads the list.
        readonly list: (location: Location) => ReadonlyArray<Model> | undefined;
        readonly sync: (location: Location) => Promise<void>;
      };
    };
  };
  readonly client: { readonly location: Pick<Context['client']['location'], 'get'> };
};

// One claim of a host slot, for example `{ replace: 'sidebar.footer', render }`.
export type SlotClaim = Parameters<Host['ui']['slot']>[0];
