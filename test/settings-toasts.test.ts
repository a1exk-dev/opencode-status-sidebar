import { expect, test } from 'vitest';
import { agentsPlugin } from '../src/plugins/agents/agents.tsx';
import { builtinPlugins } from '../src/plugins/builtin-plugins.ts';
import type { Write } from './fakes.ts';
import { openSettings, ownEditor, step } from './open-settings.ts';

function openAgents(write?: Write) {
  const settings = openSettings({ plugins: builtinPlugins, write });
  return {
    ...settings,
    editor: ownEditor(settings, 'agents', 'Toasts'),
    isOn: settings.read.own(agentsPlugin).toasts,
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
