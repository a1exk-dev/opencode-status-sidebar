import { createEffect, createRoot, createSignal } from 'solid-js';
import { describe, expect, onTestFinished, test } from 'vitest';
import type { RawOptions } from '../src/settings/options.ts';
import { choiceSetting } from '../src/settings/setting.ts';
import { settleWrites } from './fakes.ts';
import { mcp, openSettings, ownEditor, step, todo } from './open-settings.ts';

const ID = 'acme.weather';

// Makes a new object for each arrival, as a hot reload does.
const createWeather = () => ({
  id: ID,
  title: 'Weather',
  settings: {
    unit: choiceSetting({
      label: 'Unit',
      help: 'The unit of the temperature.',
      values: ['celsius', 'fahrenheit'],
      default: 'celsius',
    }),
  },
});

type Weather = ReturnType<typeof createWeather>;

// Makes the settings of Todo, MCP, and the External Sidebar plugins that `setExternal` gives.
function open(input: { readonly options?: RawOptions; readonly saved?: RawOptions } = {}) {
  const [external, setExternal] = createSignal<ReadonlyArray<Weather>>([]);
  const settings = openSettings({ ...input, plugins: () => [todo, mcp, ...external()] });
  return { ...settings, setExternal };
}

const idsOf = (items: ReadonlyArray<{ readonly id: string }>): ReadonlyArray<string> =>
  items.map(({ id }) => id);

describe('an External Sidebar plugin that arrives late', () => {
  test('notifies each reader of the list, and gets its values', () => {
    const { read, edit, setExternal } = open({
      options: { plugins: { [ID]: { unit: 'fahrenheit', startState: 'folded' } } },
    });
    const seen: Array<ReadonlyArray<string>> = [];
    createRoot((stop) => {
      onTestFinished(stop);
      createEffect(() => {
        seen.push([...idsOf(read.plugins()), '|', ...idsOf(edit.plugins)]);
      });
    });
    const weather = createWeather();
    setExternal([weather]);
    expect(seen).toEqual([
      ['todo', 'mcp', '|', 'todo', 'mcp'],
      ['todo', 'mcp', ID, '|', 'todo', 'mcp', ID],
    ]);
    expect(read.own(weather).unit()).toBe('fahrenheit');
    expect(read.startStates().get(ID)?.()).toBe('folded');
  });

  test('is on with the start state last by default', () => {
    const { read, edit, setExternal } = open();
    setExternal([createWeather()]);
    expect(idsOf(read.plugins())).toEqual(['todo', 'mcp', ID]);
    expect(edit.plugins[2]?.startState.value()).toBe('last');
  });

  test('keeps the editor of each other Sidebar plugin', () => {
    const { edit, setExternal } = open();
    const before = edit.plugins;
    setExternal([createWeather()]);
    expect(edit.plugins[0]).toBe(before[0]);
    expect(edit.plugins[1]).toBe(before[1]);
  });
});

describe('an External Sidebar plugin that goes away', () => {
  test('keeps its values until it returns', async () => {
    const settings = open();
    const { read, edit, saved, setExternal } = settings;
    setExternal([createWeather()]);
    await step(ownEditor(settings, ID, 'Unit'));
    edit.plugins[2]?.enabled.step(1);
    await settleWrites();
    const values = { [`plugins.${ID}.unit`]: 'fahrenheit', [`plugins.${ID}.enabled`]: false };
    setExternal([]);
    expect(idsOf(edit.plugins)).toEqual(['todo', 'mcp']);
    expect(read.startStates().has(ID)).toBe(false);
    expect(saved()).toEqual(values);
    const returned = createWeather();
    setExternal([returned]);
    expect(read.own(returned).unit()).toBe('fahrenheit');
    expect(idsOf(read.plugins())).toEqual(['todo', 'mcp']);
  });

  test('loses its saved values with a reset of all settings', async () => {
    const { edit, saved } = open({
      saved: { [`plugins.${ID}.unit`]: 'fahrenheit', order: [ID, 'mcp', 'todo'] },
    });
    expect(edit.all.changedCount()).toBe(2);
    edit.all.reset();
    await settleWrites();
    expect(saved()).toEqual({});
    expect(idsOf(edit.plugins)).toEqual(['todo', 'mcp']);
  });
});

describe('the warnings for an External Sidebar plugin', () => {
  const UNIT =
    '"plugins.acme.weather.unit" must be "celsius" or "fahrenheit". The Plugin ignores this value in cli.json.';

  test('come when it arrives, and not again when it returns', () => {
    const { warnings, setExternal } = open({ options: { plugins: { [ID]: { unit: 'kelvin' } } } });
    expect(warnings).toEqual([]);
    setExternal([createWeather()]);
    expect(warnings).toEqual([UNIT]);
    setExternal([]);
    setExternal([createWeather()]);
    setExternal([createWeather()]);
    expect(warnings).toEqual([UNIT]);
  });

  test('come 1 time for each incorrect value', () => {
    const { warnings, setExternal } = open({
      options: { plugins: { mcp: { enabled: 1 }, [ID]: { unit: 'kelvin', enabled: 1 } } },
    });
    expect(warnings).toHaveLength(1);
    setExternal([createWeather()]);
    expect(warnings).toEqual([
      '"plugins.mcp.enabled" must be true or false. The Plugin ignores this value in cli.json.',
      '"plugins.acme.weather.enabled" must be true or false. The Plugin ignores this value in cli.json.',
      UNIT,
    ]);
  });

  test('tell about a value in place of its settings', () => {
    const { warnings, setExternal } = open({ options: { plugins: { [ID]: 'celsius' } } });
    setExternal([createWeather()]);
    expect(warnings).toEqual([
      '"plugins.acme.weather" must be an object. The Plugin ignores this value in cli.json.',
    ]);
  });

  test('do not come for an id that never arrives', () => {
    const options = { order: [ID], plugins: { [ID]: { unit: 'kelvin' }, 'acme.stocks': 7 } };
    expect(open({ options }).warnings).toEqual([]);
  });
});
