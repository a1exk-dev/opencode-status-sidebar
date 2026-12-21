import type { Plugin } from '@opencode/plugin/tui';
import { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal, getOwner, untrack } from 'solid-js';
import { describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import type { RawOptions } from '../src/options.ts';
import type { Host } from '../src/tui.tsx';
import plugin, { start } from '../src/tui.tsx';

type Claim = Parameters<Host['ui']['slot']>[0];
type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];
type Route = ReturnType<Host['ui']['router']['current']>;
type Layer = ReturnType<Parameters<Host['keymap']['layer']>[0]>;
type Message = ReturnType<Host['data']['session']['message']['list']>[number];

// The fake storage.store reads and writes this map. Give the same map to 2 fakes to simulate a restart.
type Stored = Map<string, object>;

// The host saves each store under the file name `plugin.<id>.<key>`. It throws for a name that does not match this rule.
const STORAGE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

// A small fake of the Plugin Context. It records what the Plugin gives to the host.
// Later tickets add the members that they use.
function fakeHost(
  options: RawOptions = {},
  stored: Stored = new Map(),
  messages: ReadonlyArray<Message> = [],
): {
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
  const toasts: Array<ToastOptions> = [];
  const host: Host = {
    options,
    app: { version: '2.5.1' },
    theme: {
      text: {
        base: RGBA.fromHex('#eeeeee'),
        muted: RGBA.fromHex('#888888'),
        feedback: { warning: { base: RGBA.fromHex('#ffff00') } },
      },
      hue: { accent: { 500: RGBA.fromHex('#ff8800') } },
      border: { base: RGBA.fromHex('#444444') },
    },
    ui: {
      slot: (claim) => {
        claims.push(claim);
        return () => {
          released.push(claim);
        };
      },
      toast: {
        show: (toast) => {
          toasts.push(toast);
        },
      },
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
      // Like the host, the store reads the saved value at call time and the setter saves the mutated value.
      store: (key, { initial }) => {
        const segment = `plugin.${plugin.id}.${key}`;
        if (!STORAGE_SEGMENT.test(segment)) {
          throw new TypeError(`Invalid storage segment: ${segment}`);
        }
        const value = Object.assign(structuredClone(initial), stored.get(key));
        return [
          value,
          (mutation) => {
            mutation(value);
            stored.set(key, structuredClone(value));
            return Promise.resolve();
          },
        ];
      },
    },
  };
  return { host, claims, released, toasts, layers, setRoute };
}

const FIRST_RUN_TOAST: ToastOptions = {
  variant: 'info',
  title: 'opencode-tui',
  message:
    'To remove the built-in Sections of the sidebar, add "-opencode.sidebar.*" to "plugins" in cli.json.',
};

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

function sidebarFooter(claims: ReadonlyArray<Claim>): Extract<Claim, { append: 'sidebar.footer' }> {
  const claim = claims.find(
    (c): c is Extract<Claim, { append: 'sidebar.footer' }> => c.append === 'sidebar.footer',
  );
  if (claim === undefined) {
    throw new Error('The Plugin did not claim sidebar.footer.');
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

  test('claims append on sidebar.content and sidebar.footer with no options', () => {
    const { host, claims } = fakeHost();
    start(host);
    expect(claims.map(placement)).toEqual(['append sidebar.content', 'append sidebar.footer']);
  });

  test('shows the first-run toast on the first setup and no toast on the second setup', () => {
    const stored: Stored = new Map();
    const first = fakeHost({}, stored);
    start(first.host);
    expect(first.toasts).toEqual([FIRST_RUN_TOAST]);
    const second = fakeHost({}, stored);
    start(second.host);
    expect(second.toasts).toEqual([]);
  });

  test('shows the first-run toast also with sidebar: false', () => {
    const { host, toasts } = fakeHost({ sidebar: false });
    start(host);
    expect(toasts).toEqual([FIRST_RUN_TOAST]);
  });

  test('claims no sidebar slot with sidebar: false', () => {
    const { host, claims } = fakeHost({ sidebar: false });
    start(host);
    expect(claims.map(placement).filter((p) => p.includes('sidebar.'))).toEqual([]);
  });

  test('shows a warning toast for an incorrect value and claims the sidebar footer', () => {
    const { host, claims, toasts } = fakeHost({ sidebar: 'no' });
    start(host);
    expect(toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-tui',
        message: '"sidebar" must be true or false. The Plugin uses true.',
      },
      FIRST_RUN_TOAST,
    ]);
    expect(claims.map(placement)).toEqual(['append sidebar.content', 'append sidebar.footer']);
  });

  test('draws the opencode version and the opencode-tui version in the sidebar footer', async () => {
    const { host, claims } = fakeHost();
    start(host);
    const footer = sidebarFooter(claims);
    const t = await testRender((): JSX.Element => footer.render({ sessionID: 'ses_1' }), {
      width: 60,
      height: 2,
    });
    await t.renderOnce();
    await t.renderOnce();
    const frame = t.captureCharFrame();
    t.renderer.destroy();
    expect(frame.split('\n')[0]?.trimEnd()).toBe(`opencode: 2.5.1 │ opencode-tui: ${pkg.version}`);
  });

  test('claims replace on prompt.footer on the session route', () => {
    const { host, claims, setRoute } = fakeHost();
    start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement)).toContain('replace prompt.footer');
  });

  test('claims no prompt.footer on the home route', () => {
    const { host, claims } = fakeHost();
    start(host);
    expect(claims.map(placement)).not.toContain('replace prompt.footer');
  });

  test('releases the prompt.footer claim when the route changes from session to home', () => {
    const { host, claims, released, setRoute } = fakeHost();
    start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    setRoute({ type: 'home' });
    expect(released.map(placement)).toEqual(['replace prompt.footer']);
    expect(claims.map(placement)).toEqual([
      'append sidebar.content',
      'append sidebar.footer',
      'replace prompt.footer',
    ]);
  });

  test('claims no prompt.footer with statusLine: false', () => {
    const { host, claims, setRoute } = fakeHost({ statusLine: false });
    start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(claims.map(placement)).not.toContain('replace prompt.footer');
  });

  test('draws the Status line with the key of the command palette', async () => {
    const { host, claims, setRoute } = fakeHost();
    start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    const footer = claims.find(
      (c): c is Extract<Claim, { replace: 'prompt.footer' }> => c.replace === 'prompt.footer',
    );
    const t = await testRender(
      (): JSX.Element => footer?.render({ sessionID: 'ses_1', mode: 'normal', showDetails: false }),
      { width: 40, height: 1 },
    );
    await t.renderOnce();
    await t.renderOnce();
    const frame = t.captureCharFrame();
    t.renderer.destroy();
    expect(frame.trimEnd()).toBe('TTFT - · PP - · TG -     ctrl+p commands');
  });

  test('draws no row in sidebar.content with the empty registry of built-in Sections', async () => {
    const { host, claims } = fakeHost();
    start(host);
    const content = claims.find(
      (c): c is Extract<Claim, { append: 'sidebar.content' }> => c.append === 'sidebar.content',
    );
    const t = await testRender((): JSX.Element => content?.render({ sessionID: 'ses_1' }), {
      width: 42,
      height: 2,
    });
    await t.renderOnce();
    const frame = t.captureCharFrame();
    t.renderer.destroy();
    expect(frame.trim()).toBe('');
  });

  test('releases each claim on cleanup', () => {
    const { host, claims, released, setRoute } = fakeHost();
    const cleanup = start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    cleanup();
    expect(released).toEqual(claims);
  });

  test('registers a shadow command for session.interrupt that binds no key and lets the host run', () => {
    const { host, layers, setRoute } = fakeHost();
    start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    const command = interruptCommand(layers);
    expect(layers).toEqual([
      { mode: 'global', priority: 1, commands: [expect.objectContaining({ bind: false })] },
    ]);
    expect(command.run()).toBe(false);
  });

  test('draws esc again to interrupt after the first press of the interrupt key', async () => {
    const { host, claims, layers, setRoute } = fakeHost({}, new Map(), [RUNNING_REPLY]);
    start(host);
    setRoute({ type: 'session', sessionID: 'ses_1' });
    expect(interruptCommand(layers).run()).toBe(false);
    const footer = claims.find(
      (c): c is Extract<Claim, { replace: 'prompt.footer' }> => c.replace === 'prompt.footer',
    );
    const t = await testRender(
      (): JSX.Element => footer?.render({ sessionID: 'ses_1', mode: 'normal', showDetails: true }),
      { width: 60, height: 1 },
    );
    await t.renderOnce();
    await t.renderOnce();
    const frame = t.captureCharFrame();
    t.renderer.destroy();
    expect(frame.trimEnd()).toMatch(/esc again to interrupt$/);
  });
});
