import type { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import type { Host, SlotClaim as Claim } from '../src/host.ts';
import type { RawOptions } from '../src/options.ts';
import plugin, { start } from '../src/tui.tsx';
import type { ToastOptions } from './fakes.ts';
import { fakeStorage, fakeToast } from './fakes.ts';
import { drawColors, drawFrame, theme } from './render.ts';

type Route = ReturnType<Host['ui']['router']['current']>;
// A layer of the keymap of the Plugin Context. `Host` has no keymap, so the fake host has no keymap.
type KeymapLayer = ReturnType<Parameters<Plugin.Context['keymap']['layer']>[0]>;
type Message = ReturnType<Host['data']['session']['message']['list']>[number];

// The host saves each store under the file name `plugin.<id>.<key>`. It throws for a name that does not match this rule.
const STORAGE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

type FakeHostInput = {
  readonly options?: RawOptions;
  readonly messages?: ReadonlyArray<Message>;
};

// A small fake of the Plugin Context. It records what the Plugin gives to the host.
function fakeHost({ options = {}, messages = [] }: FakeHostInput = {}): {
  host: Host;
  claims: Array<Claim>;
  released: Array<Claim>;
  toasts: Array<ToastOptions>;
  setRoute: (route: Route) => void;
} {
  const [route, setRoute] = createSignal<Route>({ type: 'home' });
  const claims: Array<Claim> = [];
  const released: Array<Claim> = [];
  const { toast, toasts } = fakeToast();
  const storage = fakeStorage();
  const host: Host = {
    options,
    app: { version: '2.5.1' },
    theme,
    ui: {
      slot: (claim) => {
        claims.push(claim);
        return () => {
          released.push(claim);
        };
      },
      toast,
      router: { current: route },
    },
    data: { on: () => () => {}, session: { message: { list: () => [...messages] } } },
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
  return { host, claims, released, toasts, setRoute };
}

// The entry test has no Plugin Context, so each Section draws with no provider.
function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

// An assistant message of a reply that ended: TTFT 800 ms, PP 1200 tokens in 0.8 s, and 50 tokens in 1 s.
const COMPLETED_REPLY: Message = {
  id: 'a1',
  type: 'assistant',
  time: { created: 0, firstToken: 800, streamed: 1800, completed: 1900 },
  agent: 'build',
  model: { id: 'model', providerID: 'local' },
  content: [],
  tokens: { input: 900, output: 40, reasoning: 10, cache: { read: 0, write: 60 } },
};

const placement = (claim: Claim): string =>
  Object.entries(claim)
    .filter(([key]) => key !== 'render')
    .map(([key, path]) => `${key} ${String(path)}`)
    .join();

type ClaimOf<Path> = Extract<Claim, { append: Path } | { replace: Path }>;

function findClaim<Path extends 'sidebar.content' | 'sidebar.footer' | 'prompt.footer'>(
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

  test('claims one append on prompt.footer and no replace on the session route', () => {
    const { host, claims, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement).filter((p) => p.includes('prompt.footer'))).toEqual([
      'append prompt.footer',
    ]);
  });

  test('claims nothing on prompt.footer.status on the session route', () => {
    const { host, claims, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement).filter((p) => p.includes('prompt.footer.status'))).toEqual([]);
  });

  test('claims no prompt.footer on the home route', () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    expect(claims.map(placement).filter((p) => p.includes('prompt.footer'))).toEqual([]);
  });

  test('releases the prompt.footer claim when the route changes from session to home', () => {
    const { host, claims, released, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    setRoute({ type: 'home' });
    expect(released.map(placement)).toEqual(['append prompt.footer']);
    expect(claims.map(placement)).toEqual([
      'replace sidebar.content',
      'replace sidebar.footer',
      'append prompt.footer',
    ]);
  });

  test('claims no prompt.footer with statusLine: false', () => {
    const { host, claims, setRoute } = fakeHost({ options: { statusLine: false } });
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement).filter((p) => p.includes('prompt.footer'))).toEqual([]);
  });

  test('draws the speed stats of the session messages in the prompt.footer claim', async () => {
    const { host, claims, setRoute } = fakeHost({ messages: [COMPLETED_REPLY] });
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    const footer = findClaim(claims, 'prompt.footer');
    const frame = await drawFrame(
      (): JSX.Element => footer.render({ sessionID: 'ses_1', mode: 'normal', showDetails: false }),
      { width: 60, height: 1 },
    );
    expect(frame.trimEnd()).toBe('TTFT 0.8s · PP 1.2k t/s · TG 50 t/s');
  });

  test('draws no row in sidebar.content with the empty registry of built-in Sections', async () => {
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
    const { host, claims, released, setRoute } = fakeHost();
    const cleanup = start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    cleanup();
    expect(released).toEqual(claims);
  });

  test('registers no keymap layer and so no command', () => {
    const { host, setRoute } = fakeHost();
    const layers: Array<KeymapLayer> = [];
    // A Plugin registers each command in a layer of the keymap of the Plugin Context.
    const context = {
      ...host,
      keymap: {
        layer: (factory: () => KeymapLayer) => {
          layers.push(factory());
        },
      },
    };
    start(context, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(layers).toEqual([]);
  });
});
