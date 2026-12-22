import type { Host, SlotClaim as Claim } from '../src/host.ts';
import type { RawOptions } from '../src/options.ts';
import plugin from '../src/tui.tsx';
import type { ToastOptions } from './fakes.ts';
import { fakeStorage, fakeToast } from './fakes.ts';
import { theme } from './render.ts';

// The host saves each store under the file name `plugin.<id>.<key>`. It throws for a name that does not match this rule.
export const STORAGE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

type FakeHostInput = {
  readonly options?: RawOptions;
  // The reachable commands of opencode.
  readonly commands?: Host['keymap']['commands'];
  // The folder of each session.
  readonly sessions?: () => Readonly<Record<string, string>>;
  // Gives the project of a folder. The default is a main checkout.
  readonly locate?: (directory: string) => Promise<ProjectFolders>;
};

// The root of the checkout, and the root of the main checkout.
type ProjectFolders = { readonly directory: string; readonly canonical: string };

// A small fake of the Plugin Context. It records what the Plugin gives to the host.
export function fakeHost({
  options = {},
  commands = () => [],
  sessions = () => ({ ses_1: '/srv/app' }),
  locate = (directory) => Promise.resolve({ directory, canonical: directory }),
}: FakeHostInput = {}): {
  host: Host;
  claims: Array<Claim>;
  released: Array<Claim>;
  toasts: Array<ToastOptions>;
} {
  const claims: Array<Claim> = [];
  const released: Array<Claim> = [];
  const { toast, toasts } = fakeToast();
  const storage = fakeStorage();
  const host: Host = {
    options,
    app: { version: '2.5.1' },
    theme,
    keymap: { commands },
    data: {
      session: {
        get: (sessionID) => {
          const directory = sessions()[sessionID];
          return directory === undefined ? undefined : { location: { directory } };
        },
      },
    },
    client: {
      location: {
        get: async (input) => {
          const directory = input?.location?.directory ?? '/';
          return { directory, project: { id: 'prj_1', ...(await locate(directory)) } };
        },
      },
    },
    ui: {
      slot: (claim) => {
        claims.push(claim);
        return () => {
          released.push(claim);
        };
      },
      toast,
    },
    storage: {
      store: (key, input) => {
        const segment = `plugin.${plugin.id}.${key}`;
        if (!STORAGE_SEGMENT.test(segment)) {
          throw new TypeError(`Invalid storage segment: ${segment}`);
        }
        return storage.store(key, input);
      },
    },
  };
  return { host, claims, released, toasts };
}

type ClaimOf<Path> = Extract<Claim, { append: Path } | { replace: Path }>;

// Gives the claim of the Plugin on a sidebar slot.
export function findClaim<Path extends 'sidebar.content' | 'sidebar.footer'>(
  claims: ReadonlyArray<Claim>,
  path: Path,
): ClaimOf<Path> {
  const claim = claims.find(
    (c): c is ClaimOf<Path> =>
      ('append' in c && c.append === path) || ('replace' in c && c.replace === path),
  );
  if (claim === undefined) {
    throw new Error(`The Plugin did not claim ${path}.`);
  }
  return claim;
}
