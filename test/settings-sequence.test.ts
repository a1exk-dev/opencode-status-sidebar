import { describe, expect, test } from 'vitest';
import type { Json } from '../src/settings/options.ts';
import { settleWrites } from './fakes.ts';
import { openSettings } from './open-settings.ts';

const plugins = ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id.toUpperCase(), settings: {} }));

type Opened = Pick<ReturnType<typeof openSettings>, 'edit' | 'saved' | 'toasts' | 'warnings'> & {
  // The ids of the Sidebar plugins that show, from the top to the bottom.
  readonly shown: () => string;
  // The ids of all Sidebar plugins in the edit interface.
  readonly listed: () => string;
};

const idsOf = (items: ReadonlyArray<{ readonly id: string }>): string =>
  items.map(({ id }) => id).join(' ');

// Makes the settings of 4 Sidebar plugins with the default sequence a, b, c, d.
function open({
  order,
  saved,
  off = [],
}: {
  readonly order?: Json;
  readonly saved?: Json;
  readonly off?: ReadonlyArray<string>;
} = {}): Opened {
  const { read, ...rest } = openSettings({
    plugins,
    options: { order },
    saved: {
      ...(saved === undefined ? null : { order: saved }),
      ...Object.fromEntries(off.map((id) => [`plugins.${id}.enabled`, false])),
    },
  });
  return {
    ...rest,
    shown: () => idsOf(read.plugins()),
    listed: () => idsOf(rest.edit.plugins),
  };
}

describe('the sequence', () => {
  test.each<[string, Json | undefined, Json | undefined, string]>([
    ['is the default with no order', undefined, undefined, 'a b c d'],
    ['puts the Sidebar plugins with no position at the end', ['d', 'b'], undefined, 'd b a c'],
    ['ignores unknown and repeated ids', ['d', 'x', 7, 'b', 'd'], undefined, 'd b a c'],
    ['is the default for an empty list', [], undefined, 'a b c d'],
    ['is the default for an incorrect order', 'd c b a', undefined, 'a b c d'],
    ['comes only from the saved order', ['d', 'c'], ['b'], 'b a c d'],
    ['comes from cli.json for an incorrect saved order', ['d'], 'b', 'd a b c'],
    ['ignores unknown and repeated saved ids', undefined, ['c', 'x', 'c'], 'c a b d'],
  ])('%s', (_case, order, saved, expected) => {
    const { shown, listed, toasts } = open({ order, saved });
    expect([shown(), listed()]).toEqual([expected, expected]);
    expect(toasts).toEqual([]);
  });

  test('keeps the position of a Sidebar plugin that is off', async () => {
    const { shown, listed, edit } = open({ order: ['d', 'b'], off: ['b'] });
    expect([shown(), listed()]).toEqual(['d a c', 'd b a c']);
    edit.plugins[1]?.enabled.reset();
    await settleWrites();
    expect(shown()).toBe('d b a c');
  });
});

describe('the warning for order', () => {
  test.each<Json>(['mcp', null, { a: 1 }])('shows for %o, which is not a list', (order) => {
    expect(open({ order }).warnings).toEqual([
      '"order" must be a list of Sidebar plugin ids. The Plugin ignores this value in cli.json.',
    ]);
  });

  test('does not show for a list, and not for an incorrect saved value', () => {
    expect(open({ order: ['x', 'a', 'a', 7] }).warnings).toEqual([]);
    expect(open({ saved: 'x' }).warnings).toEqual([]);
  });
});

describe('a move', () => {
  test.each<[string, string, 1 | -1, string]>([
    ['down', 'b', 1, 'a c b d'],
    ['up', 'b', -1, 'b a c d'],
    ['past a Sidebar plugin that is off', 'd', -1, 'a b d c'],
  ])('%s changes the position by 1 step', async (_case, id, direction, expected) => {
    const { edit, listed, saved } = open({ off: ['c'] });
    edit.sequence.move(id, direction);
    await settleWrites();
    expect(listed()).toBe(expected);
    expect(saved()).toEqual({ 'plugins.c.enabled': false, order: expected.split(' ') });
  });

  test.each<[string, 1 | -1]>([
    ['a', -1],
    ['d', 1],
    ['x', 1],
  ])('of %s by %i does nothing at an end or for an unknown id', async (id, direction) => {
    const order = ['a', 'x', 'b', 'c', 'd'];
    const { edit, saved } = open({ saved: order });
    edit.sequence.move(id, direction);
    await settleWrites();
    expect(saved()).toEqual({ order });
  });

  test('before the end of the write of an earlier move gives 2 steps', async () => {
    const { edit, listed } = open();
    edit.sequence.move('a', 1);
    edit.sequence.move('a', 1);
    await settleWrites();
    expect(listed()).toBe('b c a d');
  });

  test('saves only the known ids, and keeps the other saved settings', async () => {
    const { edit, saved } = open({ saved: ['x', 'c', 'x'], off: ['later'] });
    edit.sequence.move('c', 1);
    await settleWrites();
    expect(saved()).toEqual({
      'plugins.later.enabled': false,
      order: ['a', 'c', 'b', 'd'],
    });
  });

  test.each<[string, Json | undefined]>([
    ['the default', undefined],
    ['cli.json', ['b', 'a']],
  ])('back to the sequence of %s deletes the saved sequence', async (_place, order) => {
    const { edit, saved } = open({ order });
    edit.sequence.move('d', -1);
    await settleWrites();
    expect(edit.sequence.changed()).toBe(true);
    edit.sequence.move('d', 1);
    await settleWrites();
    expect(saved()).toEqual({});
    expect(edit.sequence.changed()).toBe(false);
  });
});

describe('a reset of the sequence', () => {
  test.each<[string, Json | undefined, string]>([
    ['default', undefined, 'a b c d'],
    ['cli.json', ['d'], 'd a b c'],
  ])('gives the sequence of %s', async (place, order, expected) => {
    const { edit, saved, listed } = open({ order, saved: ['c', 'x'], off: ['b'] });
    expect(edit.sequence.resetTo).toEqual({ value: expected.split(' '), place });
    edit.sequence.reset();
    await settleWrites();
    expect(listed()).toBe(expected);
    expect(saved()).toEqual({ 'plugins.b.enabled': false });
  });
});
