import type { JSX } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import type { SlotClaim } from '../src/host.ts';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import { fakeHost, findClaim } from './fake-host.ts';
import { openSidebar } from './open-sidebar.tsx';
import { drawFrame } from './render.ts';

const APP = '/srv/app';
const IDS = ['context', 'speed', 'todo', 'skills', 'mcp', 'agents'];

const allBut = (shown: string): ReadonlyArray<string> => IDS.filter((id) => id !== shown);

const placement = (claim: SlotClaim): string =>
  Object.entries(claim)
    .filter(([key]) => key !== 'render')
    .map(([key, path]) => `${key} ${String(path)}`)
    .join();

const REPLACE = ['replace sidebar.content', 'replace sidebar.footer'];
const APPEND = ['append sidebar.content', 'append sidebar.footer'];

type Started = ReturnType<typeof fakeHost> & {
  // The claims that the host draws now.
  readonly drawn: () => ReadonlyArray<string>;
  readonly stop: () => void;
};

function startWith(input: Parameters<typeof fakeHost>[0]): Started {
  const fake = fakeHost(input);
  const stop = start(fake.host, Pass, fakeGit().git);
  return { ...fake, drawn: () => fake.claims.filter(fake.draws).map(placement), stop };
}

describe('a change of the saved settings while opencode runs', () => {
  test('of sidebarMode replaces the slot claims, and the background data continues', async () => {
    const { drawn, saveSettings, handlerCount, stop } = startWith({});
    const handlers = handlerCount();
    await saveSettings({ sidebarMode: 'append' });
    expect(drawn()).toEqual(APPEND);
    expect(handlerCount()).toBe(handlers);
    await saveSettings({ sidebarMode: undefined });
    expect(drawn()).toEqual(REPLACE);
    stop();
    expect([drawn(), handlerCount()]).toEqual([[], 0]);
  });

  test('of sidebar removes the slot claims and stops the background data, and the reverse', async () => {
    const { drawn, saveSettings, handlerCount, stop } = startWith({
      options: { sidebarMode: 'append' },
    });
    const handlers = handlerCount();
    // The toasts of the subagents and shells do not follow `sidebar`, so their handlers stay.
    const withoutSidebar = startWith({ options: { sidebar: false } }).handlerCount();
    expect(withoutSidebar).toBeLessThan(handlers);
    await saveSettings({ sidebar: false });
    expect([drawn(), handlerCount()]).toEqual([[], withoutSidebar]);
    await saveSettings({ sidebar: undefined });
    expect([drawn(), handlerCount()]).toEqual([APPEND, handlers]);
    stop();
    expect([drawn(), handlerCount()]).toEqual([[], 0]);
  });

  test('that gives the same value keeps the slot claims', async () => {
    const { claims, saveSettings } = startWith({ settings: { sidebar: 'no', sidebarMode: 7 } });
    await saveSettings({ sidebar: undefined, sidebarMode: undefined });
    expect(claims.map(placement)).toEqual(REPLACE);
  });

  test('after the stop of the Plugin does nothing', async () => {
    const { claims, saveSettings, stop } = startWith({ settings: { sidebar: false } });
    stop();
    await saveSettings({ sidebar: undefined });
    expect(claims).toEqual([]);
  });
});

test('a saved value wins over cli.json, and the incorrect option still gives a toast', () => {
  const { drawn, toasts } = startWith({
    options: { sidebarMode: 'hide', sidebar: false },
    settings: { sidebar: true, sidebarMode: 'append' },
  });
  expect(drawn()).toEqual(APPEND);
  expect(toasts.map(({ message }) => message)).toEqual([
    '"sidebarMode" must be "replace" or "append". The Plugin ignores this value in cli.json.',
  ]);
});

test('enabled: false in cli.json removes the title row and the body of the Sidebar plugin', async () => {
  const fake = fakeHost({
    options: {
      plugins: Object.fromEntries(allBut('todo').map((id) => [id, { enabled: false }])),
    },
  });
  const screen = await openSidebar(fake, fakeGit().git);
  expect((await screen.frame()).slice(4)).toEqual(['▼ Todo:', '', '  no tasks yet']);
  screen.destroy();
});

test('with all Sidebar plugins off, only the Header and the versions footer show', async () => {
  const fake = fakeHost({
    settings: Object.fromEntries(IDS.map((id) => [`plugins.${id}.enabled`, false])),
  });
  const screen = await openSidebar(fake, fakeGit().git);
  expect(await screen.frame()).toEqual([APP, '', '═'.repeat(30)]);
  screen.destroy();
  const footer = findClaim(fake.claims, 'sidebar.footer');
  const frame = await drawFrame((): JSX.Element => footer.render({ sessionID: 'ses_1' }), {
    width: 60,
    height: 2,
  });
  expect(frame).toContain('opencode: 2.5.1');
});

describe('a Sidebar plugin that goes off and on again', () => {
  const input = {
    settings: Object.fromEntries(allBut('skills').map((id) => [`plugins.${id}.enabled`, false])),
    skills: () => ({ [APP]: [{ id: 'plan', name: 'plan', path: `${APP}/plan/SKILL.md` }] }),
  };

  test('starts with closed lists', async () => {
    const fake = fakeHost(input);
    const screen = await openSidebar(fake, fakeGit().git);
    const closed = await screen.frame();
    await screen.click(
      8,
      closed.findIndex((row) => row.includes('1 more available')),
    );
    expect((await screen.frame()).join('\n')).toContain('plan');
    await fake.saveSettings({ 'plugins.skills.enabled': false });
    expect((await screen.frame()).join('\n')).not.toContain('Skills');
    await fake.saveSettings({ 'plugins.skills.enabled': undefined });
    expect(await screen.frame()).toEqual(closed);
    screen.destroy();
  });

  test('keeps its fold state', async () => {
    const fake = fakeHost(input);
    const screen = await openSidebar(fake, fakeGit().git);
    await screen.frame();
    await screen.click(2, 4);
    const folded = await screen.frame();
    expect(folded[4]).toMatch(/^▶/u);
    await fake.saveSettings({ 'plugins.skills.enabled': false });
    await screen.frame();
    await fake.saveSettings({ 'plugins.skills.enabled': undefined });
    expect(await screen.frame()).toEqual(folded);
    screen.destroy();
  });
});
