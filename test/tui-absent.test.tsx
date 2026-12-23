import type { JSX } from '@opentui/solid';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { registerSidebarPlugin } from '../src/external/register.tsx';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import { authorContext } from './author-context.ts';
import { openExternal, warning } from './open-external.ts';
import { addEntry } from './registry-entries.ts';

const titled = (title: string): SidebarPlugin => ({
  id: `acme.${title.toLowerCase()}`,
  title,
  create: () => ({ render: (): JSX.Element => <text>Oslo</text> }),
});

const WEATHER_TOAST = warning(
  'Weather needs opencode-status-sidebar. Install it, or turn it on in /plugins.',
);

const wait = (seconds: number): void => {
  vi.advanceTimersByTime(seconds * 1000);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('without this Plugin', () => {
  test('1 toast names the External Sidebar plugin after 30 seconds', () => {
    const { context, toasts } = authorContext();
    registerSidebarPlugin(context, titled('Weather'));
    wait(29.999);
    expect(toasts).toEqual([]);
    wait(0.001);
    expect(toasts).toEqual([WEATHER_TOAST]);
    wait(60);
    expect(toasts).toHaveLength(1);
  });

  test('1 toast names 2 External Sidebar plugins of 2 Plugins', () => {
    const first = authorContext();
    const second = authorContext();
    registerSidebarPlugin(first.context, titled('Weather'));
    wait(5);
    registerSidebarPlugin(second.context, titled('Builds'));
    wait(60);
    expect([...first.toasts, ...second.toasts]).toEqual([
      warning(
        'Weather and Builds need opencode-status-sidebar. Install it, or turn it on in /plugins.',
      ),
    ]);
  });

  test('a hot reload before the toast starts a new wait of 30 seconds, and 1 toast shows', () => {
    const old = authorContext();
    registerSidebarPlugin(old.context, titled('Weather'));
    wait(20);
    old.end();
    const current = authorContext();
    registerSidebarPlugin(current.context, titled('Weather'));
    wait(29.999);
    expect([...old.toasts, ...current.toasts]).toEqual([]);
    wait(60);
    expect(old.toasts).toEqual([]);
    expect(current.toasts).toEqual([WEATHER_TOAST]);
  });

  test('a hot reload after the toast shows no second toast', () => {
    const old = authorContext();
    registerSidebarPlugin(old.context, titled('Weather'));
    wait(30);
    old.end();
    const current = authorContext();
    registerSidebarPlugin(current.context, titled('Weather'));
    wait(60);
    expect(old.toasts).toEqual([WEATHER_TOAST]);
    expect(current.toasts).toEqual([]);
  });

  test('the remove function stops the wait', () => {
    const { context, toasts } = authorContext();
    const remove = registerSidebarPlugin(context, titled('Weather'));
    wait(20);
    remove();
    expect(vi.getTimerCount()).toBe(0);
    wait(60);
    expect(toasts).toEqual([]);
  });

  test('the end of the keymap layer stops the wait', () => {
    const { context, end, toasts } = authorContext();
    registerSidebarPlugin(context, titled('Weather'));
    wait(20);
    end();
    expect(vi.getTimerCount()).toBe(0);
    wait(60);
    expect(toasts).toEqual([]);
  });

  test.each<[string, unknown, string]>([
    ['no title', { ...titled('Builds'), title: undefined }, 'Weather and acme.builds need'],
    ['no title and no id', undefined, 'Weather and an unknown Sidebar plugin need'],
    ['an equal title', { ...titled('Weather'), id: 'other.weather' }, 'Weather needs'],
  ])('the toast also names an External Sidebar plugin with %s', (_case, plugin, start) => {
    const { context, toasts } = authorContext();
    registerSidebarPlugin(context, titled('Weather'));
    addEntry(plugin);
    wait(30);
    expect(toasts).toEqual([
      warning(`${start} opencode-status-sidebar. Install it, or turn it on in /plugins.`),
    ]);
  });
});

describe('with this Plugin', () => {
  test.each([
    ['starts before the call', 0],
    ['starts 29 seconds after the call', 29],
  ])('no toast shows when it %s', async (_case, seconds) => {
    const { context, toasts } = authorContext();
    const register = (): (() => void) => registerSidebarPlugin(context, titled('Weather'));
    if (seconds > 0) {
      register();
      wait(seconds);
    }
    const { fake } = await openExternal();
    if (seconds === 0) {
      register();
    }
    wait(60);
    expect([...toasts, ...fake.toasts]).toEqual([]);
  });

  test('no toast shows when it starts and ends before the 30 seconds end', async () => {
    const { context, toasts } = authorContext();
    registerSidebarPlugin(context, titled('Weather'));
    wait(10);
    const { release, fake } = await openExternal();
    wait(10);
    release();
    wait(60);
    expect([...toasts, ...fake.toasts]).toEqual([]);
  });

  test('no toast shows when the setting sidebar is off', async () => {
    const { context, toasts } = authorContext();
    registerSidebarPlugin(context, titled('Weather'));
    const { fake } = await openExternal({ options: { sidebar: false } });
    wait(60);
    expect([...toasts, ...fake.toasts]).toEqual([]);
  });
});
