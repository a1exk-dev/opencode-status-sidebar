import type { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import type { Host, SlotClaim as Claim } from '../src/host.ts';
import type { RawOptions } from '../src/options.ts';
import plugin, { start } from '../src/tui.tsx';
import type { ToastOptions } from './fakes.ts';
import { fakeStorage, fakeToast } from './fakes.ts';
import { drawColors, drawFrame, theme } from './render.ts';

// A layer of the keymap of the Plugin Context. `Host` has no `layer`, so the fake host has no `layer`.
type KeymapLayer = ReturnType<Parameters<Plugin.Context['keymap']['layer']>[0]>;

// The host saves each store under the file name `plugin.<id>.<key>`. It throws for a name that does not match this rule.
const STORAGE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

type FakeHostInput = {
  readonly options?: RawOptions;
};

// A small fake of the Plugin Context. It records what the Plugin gives to the host.
function fakeHost({ options = {} }: FakeHostInput = {}): {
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
    keymap: { commands: () => [] },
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

// The entry test has no Plugin Context, so each Sidebar plugin draws with no provider.
function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

const placement = (claim: Claim): string =>
  Object.entries(claim)
    .filter(([key]) => key !== 'render')
    .map(([key, path]) => `${key} ${String(path)}`)
    .join();

type ClaimOf<Path> = Extract<Claim, { append: Path } | { replace: Path }>;

function findClaim<Path extends 'sidebar.content' | 'sidebar.footer'>(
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

describe('the Plugin entry', () => {
  test('has the id a1exk-dev.opencode-status-sidebar', () => {
    const definition: Plugin.Definition = plugin;
    expect(definition.id).toBe('a1exk-dev.opencode-status-sidebar');
  });

  test('has an id that the host accepts in a storage file name', () => {
    expect(plugin.id).toMatch(STORAGE_SEGMENT);
  });

  test('claims replace on sidebar.content and sidebar.footer with no options', () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test.each([
    ['replace', ['replace sidebar.content', 'replace sidebar.footer']],
    ['append', ['append sidebar.content', 'append sidebar.footer']],
  ])('claims the sidebar slots for sidebarMode %o', (sidebarMode, expected) => {
    const { host, claims } = fakeHost({ options: { sidebarMode } });
    start(host, Pass);
    expect(claims.map(placement)).toEqual(expected);
  });

  test('shows no toast on the first setup', () => {
    const { host, toasts } = fakeHost();
    start(host, Pass);
    expect(toasts).toEqual([]);
  });

  test('shows a warning toast for an incorrect sidebarMode and claims replace', () => {
    const { host, claims, toasts } = fakeHost({ options: { sidebarMode: 'hide' } });
    start(host, Pass);
    expect(toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-status-sidebar',
        message: '"sidebarMode" must be "replace" or "append". The Plugin uses "replace".',
      },
    ]);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test('shows a warning toast and claims no sidebar slot with sidebar: false and a sidebarMode', () => {
    const { host, claims, toasts } = fakeHost({
      options: { sidebar: false, sidebarMode: 'append' },
    });
    start(host, Pass);
    expect(toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-status-sidebar',
        message: '"sidebar" is false, so the Plugin ignores "sidebarMode".',
      },
    ]);
    expect(claims.map(placement).filter((p) => p.includes('sidebar.'))).toEqual([]);
  });

  test('claims no sidebar slot with sidebar: false', () => {
    const { host, claims } = fakeHost({ options: { sidebar: false } });
    start(host, Pass);
    expect(claims.map(placement).filter((p) => p.includes('sidebar.'))).toEqual([]);
  });

  test('shows a warning toast for an incorrect value and claims the sidebar footer', () => {
    const { host, claims, toasts } = fakeHost({ options: { sidebar: 'no' } });
    start(host, Pass);
    expect(toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-status-sidebar',
        message: '"sidebar" must be true or false. The Plugin uses true.',
      },
    ]);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test('draws the opencode version and the opencode-status-sidebar version in the sidebar footer', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    const footer = findClaim(claims, 'sidebar.footer');
    const frame = await drawFrame((): JSX.Element => footer.render({ sessionID: 'ses_1' }), {
      width: 60,
      height: 2,
    });
    expect(frame.split('\n')[0]?.trimEnd()).toBe(
      `opencode: 2.5.1 │ status-sidebar: ${pkg.version}, inherit`,
    );
  });

  test('draws the sidebar footer in the colors of the opencode theme', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    const footer = findClaim(claims, 'sidebar.footer');
    const { rows, fg } = await drawColors(
      (): JSX.Element => footer.render({ sessionID: 'ses_1' }),
      { width: 60, height: 2 },
    );
    const row = rows[0] ?? '';
    const at = (part: string): RGBA | undefined => fg(0, row.indexOf(part));
    expect({
      opencodeLabel: at('opencode:'),
      opencodeVersion: at('2.5.1'),
      separator: at('│'),
      statusSidebarLabel: at('status-sidebar:'),
      statusSidebarVersion: at(pkg.version),
      themeName: at('inherit'),
    }).toEqual({
      opencodeLabel: theme.text.muted,
      opencodeVersion: theme.text.base,
      separator: theme.text.faint,
      statusSidebarLabel: theme.text.muted,
      statusSidebarVersion: theme.text.base,
      themeName: theme.text.base,
    });
  });

  test('draws no row in sidebar.content with the empty registry of Built-in Sidebar plugins', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    const content = findClaim(claims, 'sidebar.content');
    const frame = await drawFrame((): JSX.Element => content.render({ sessionID: 'ses_1' }), {
      width: 42,
      height: 2,
    });
    expect(frame.trim()).toBe('');
  });

  test('releases each claim on cleanup', () => {
    const { host, claims, released } = fakeHost();
    const cleanup = start(host, Pass);
    cleanup();
    expect(released).toEqual(claims);
  });

  test('registers no keymap layer and so no command', () => {
    const { host } = fakeHost();
    const layers: Array<KeymapLayer> = [];
    // A Plugin registers each command in a layer of the keymap of the Plugin Context.
    const context = {
      ...host,
      keymap: {
        ...host.keymap,
        layer: (factory: () => KeymapLayer) => {
          layers.push(factory());
        },
      },
    };
    start(context, Pass);
    expect(layers).toEqual([]);
  });
});
