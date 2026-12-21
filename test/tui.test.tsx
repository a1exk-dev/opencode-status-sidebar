import type { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal, getOwner, untrack } from 'solid-js';
import { describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import type { Host } from '../src/host.ts';
import type { RawOptions } from '../src/options.ts';
import plugin, { start } from '../src/tui.tsx';
import type { ToastOptions } from './fakes.ts';
import { fakeStorage, fakeToast } from './fakes.ts';
import { drawColors, drawFrame, theme } from './render.ts';

type Claim = Parameters<Host['ui']['slot']>[0];
type Route = ReturnType<Host['ui']['router']['current']>;
type Layer = ReturnType<Parameters<Host['keymap']['layer']>[0]>;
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
  layers: Array<Layer>;
  setRoute: (route: Route) => void;
} {
  const [route, setRoute] = createSignal<Route>({ type: 'home' });
  const layers: Array<Layer> = [];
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
    keymap: {
      shortcuts: (id) => (id === 'session.interrupt' ? ['escape'] : ['ctrl+p']),
      // Like the host, the keymap runs the factory once untracked. The host makes the layer under the owner of the
      // caller, if there is one, and finds the keymap provider from that owner. An owner that the Plugin made has no
      // provider, so the host then fails.
      layer: (factory) => {
        if (getOwner() !== null) {
          throw new Error('Keymap.Provider is missing');
        }
        layers.push(untrack(factory));
      },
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
  return { host, claims, released, toasts, layers, setRoute };
}

// The entry test has no Plugin Context, so each Section draws with no provider.
function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

// An assistant message with no completed time: the reply runs.
const RUNNING_REPLY: Message = {
  id: 'a1',
  type: 'assistant',
  time: { created: 0 },
  agent: 'build',
  model: { id: 'model', providerID: 'local' },
  content: [],
};

type Command = NonNullable<Layer['commands']>[number];

function interruptCommand(layers: ReadonlyArray<Layer>): Command {
  const command = layers
    .flatMap((layer) => layer.commands ?? [])
    .find((c) => c.id === 'session.interrupt');
  if (command === undefined) {
    throw new Error('The Plugin registered no session.interrupt command.');
  }
  return command;
}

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
  test('has the id a1exk-dev.opencode-tui', () => {
    const definition: Plugin.Definition = plugin;
    expect(definition.id).toBe('a1exk-dev.opencode-tui');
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
        title: 'opencode-tui',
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
        title: 'opencode-tui',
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
        title: 'opencode-tui',
        message: '"sidebar" must be true or false. The Plugin uses true.',
      },
    ]);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test('draws the opencode version and the opencode-tui version in the sidebar footer', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    const footer = findClaim(claims, 'sidebar.footer');
    const frame = await drawFrame((): JSX.Element => footer.render({ sessionID: 'ses_1' }), {
      width: 60,
      height: 2,
    });
    expect(frame.split('\n')[0]?.trimEnd()).toBe(
      `opencode: 2.5.1 │ opencode-tui: ${pkg.version}, inherit`,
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
      opencodeTuiLabel: at('opencode-tui:'),
      opencodeTuiVersion: at(pkg.version),
      themeName: at('inherit'),
    }).toEqual({
      opencodeLabel: theme.text.muted,
      opencodeVersion: theme.text.base,
      separator: theme.text.faint,
      opencodeTuiLabel: theme.text.muted,
      opencodeTuiVersion: theme.text.base,
      themeName: theme.text.base,
    });
  });

  test('claims replace on prompt.footer on the session route', () => {
    const { host, claims, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement)).toContain('replace prompt.footer');
  });

  test('claims no prompt.footer on the home route', () => {
    const { host, claims } = fakeHost();
    start(host, Pass);
    expect(claims.map(placement)).not.toContain('replace prompt.footer');
  });

  test('releases the prompt.footer claim when the route changes from session to home', () => {
    const { host, claims, released, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    setRoute({ type: 'home' });
    expect(released.map(placement)).toEqual(['replace prompt.footer']);
    expect(claims.map(placement)).toEqual([
      'replace sidebar.content',
      'replace sidebar.footer',
      'replace prompt.footer',
    ]);
  });

  test('claims no prompt.footer with statusLine: false', () => {
    const { host, claims, setRoute } = fakeHost({ options: { statusLine: false } });
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement)).not.toContain('replace prompt.footer');
  });

  test('draws the Status line with the key of the command palette', async () => {
    const { host, claims, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    const footer = findClaim(claims, 'prompt.footer');
    const frame = await drawFrame(
      (): JSX.Element => footer.render({ sessionID: 'ses_1', mode: 'normal', showDetails: false }),
      { width: 40, height: 1 },
    );
    expect(frame.trimEnd()).toBe('TTFT - · PP - · TG -     ctrl+p commands');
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

  test('registers a shadow command for session.interrupt that binds no key', () => {
    const { host, layers, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(layers).toEqual([
      {
        mode: 'global',
        priority: 1,
        commands: [expect.objectContaining({ id: 'session.interrupt', bind: false })],
      },
    ]);
  });

  test('lets the host command run after the shadow command', () => {
    const { host, layers, setRoute } = fakeHost();
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(interruptCommand(layers).run()).toBe(false);
  });

  test('draws esc again to interrupt after the first press of the interrupt key', async () => {
    const { host, claims, layers, setRoute } = fakeHost({ messages: [RUNNING_REPLY] });
    start(host, Pass);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(interruptCommand(layers).run()).toBe(false);
    const footer = findClaim(claims, 'prompt.footer');
    const frame = await drawFrame(
      (): JSX.Element => footer.render({ sessionID: 'ses_1', mode: 'normal', showDetails: true }),
      { width: 60, height: 1 },
    );
    expect(frame.trimEnd()).toMatch(/esc again to interrupt$/);
  });
});
