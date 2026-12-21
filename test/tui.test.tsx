import type { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import type { RawOptions } from '../src/options.ts';
import type { Host } from '../src/tui.tsx';
import plugin, { start } from '../src/tui.tsx';

type Claim = Parameters<Host['ui']['slot']>[0];
type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];

// The fake storage.store reads and writes this map. Give the same map to 2 fakes to simulate a restart.
type Stored = Map<string, object>;

// A small fake of the Plugin Context. It records what the Plugin gives to the host.
// Later tickets add the members that they use, for example the router.
function fakeHost(
  options: RawOptions = {},
  stored: Stored = new Map(),
): {
  host: Host;
  claims: Array<Claim>;
  released: Array<Claim>;
  toasts: Array<ToastOptions>;
} {
  const claims: Array<Claim> = [];
  const released: Array<Claim> = [];
  const toasts: Array<ToastOptions> = [];
  const host: Host = {
    options,
    app: { version: '2.5.1' },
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
    },
    storage: {
      // Like the host, the store reads the saved value at call time and the setter saves the mutated value.
      store: (key, { initial }) => {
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
  return { host, claims, released, toasts };
}

const FIRST_RUN_TOAST: ToastOptions = {
  variant: 'info',
  title: 'opencode-tui',
  message:
    'To remove the built-in Sections of the sidebar, add "-opencode.sidebar.*" to "plugins" in cli.json.',
};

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
  test('has the id @a1exk-dev/opencode-tui', () => {
    const definition: Plugin.Definition = plugin;
    expect(definition.id).toBe('@a1exk-dev/opencode-tui');
  });

  test('claims append on sidebar.footer with no options', () => {
    const { host, claims } = fakeHost();
    start(host);
    expect(claims.map(placement)).toEqual(['append sidebar.footer']);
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
    expect(claims.map(placement)).toEqual(['append sidebar.footer']);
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

  test('releases each claim on cleanup', () => {
    const { host, claims, released } = fakeHost();
    const cleanup = start(host);
    cleanup();
    expect(released).toEqual(claims);
  });
});
