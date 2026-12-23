import { expect, test } from 'vitest';
import { agentsPlugin } from '../src/plugins/agents/agents.tsx';
import { builtinPlugins } from '../src/plugins/registry.ts';
import { createSettings } from '../src/settings/settings.ts';
import type { Stored, Write } from './fakes.ts';
import { fakeStorage, fakeToast } from './fakes.ts';
import { step } from './open-settings.ts';

function openAgents(write?: Write) {
  const stored: Stored = new Map();
  const { toast, toasts } = fakeToast();
  const { read, edit } = createSettings({
    options: {},
    plugins: builtinPlugins,
    storage: fakeStorage(stored, write),
    toast,
  });
  const editor = edit.plugins
    .find(({ id }) => id === 'agents')
    ?.own.find(({ label }) => label === 'Toasts');
  if (editor === undefined) {
    throw new Error('Agents & shells has no setting Toasts.');
  }
  return {
    editor,
    toasts,
    isOn: read.own(agentsPlugin).toasts,
    saved: () => ({ ...stored.get('settings') }),
  };
}

test('Agents & shells has the setting Toasts, which is on by default', async () => {
  const { editor, isOn, saved } = openAgents();
  expect([editor.value(), isOn()]).toEqual([true, true]);
  await step(editor);
  expect([isOn(), saved()]).toEqual([false, { 'plugins.agents.toasts': false }]);
  await step(editor);
  expect([isOn(), saved()]).toEqual([true, {}]);
});

test('a failed write gives its error toast, and Toasts keeps its value', async () => {
  const { editor, isOn, toasts } = openAgents('rejects');
  await step(editor);
  expect(isOn()).toBe(true);
  expect(toasts.map(({ variant }) => variant)).toEqual(['error']);
});
