import { expect, test } from 'vitest';
import { openSettings, step } from './open-settings.ts';

test('the start state goes from last to folded to expanded, and only a difference is saved', async () => {
  const { read, edit, saved } = openSettings();
  const start = edit.plugins[1]?.startState;
  if (start === undefined) {
    throw new Error('MCP has no start state.');
  }
  expect([start.label, start.value()]).toEqual(['Start state', 'last']);
  expect(await step(start)).toBe('folded');
  expect(saved()).toEqual({ 'plugins.mcp.startState': 'folded' });
  expect(read.startStates().get('mcp')?.()).toBe('folded');
  expect(read.startStates().get('todo')?.()).toBe('last');
  expect(await step(start)).toBe('expanded');
  expect(await step(start)).toBe('last');
  expect(saved()).toEqual({});
});

test('an incorrect start state in cli.json gives a warning, and the default applies', () => {
  const { read, warnings } = openSettings({
    options: { plugins: { mcp: { startState: 'closed' }, todo: { startState: 'expanded' } } },
  });
  expect(read.startStates().get('mcp')?.()).toBe('last');
  expect(read.startStates().get('todo')?.()).toBe('expanded');
  expect(warnings).toEqual([
    '"plugins.mcp.startState" must be "last", "folded", or "expanded". The Plugin ignores this value in cli.json.',
  ]);
});
