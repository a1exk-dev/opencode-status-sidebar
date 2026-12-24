import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { Json } from '../src/settings/options.ts';
import { settleWrites } from './fakes.ts';
import { openSettings } from './open-settings.ts';

const NAMES = ['a', 'b', 'c', 'd'];

const PLUGINS = new Map(
  [...NAMES, 'me.x', 'me.y', 'me.z'].map((id) => [
    id,
    { id, title: id.toUpperCase(), settings: {} },
  ]),
);

type Opened = Pick<ReturnType<typeof openSettings>, 'edit' | 'saved' | 'toasts' | 'warnings'> & {
  // The ids of the Sidebar plugins that show, from the top to the bottom.
  readonly shown: () => string;
  // The ids of all Sidebar plugins in the edit interface.
  readonly listed: () => string;
  // Changes the present Sidebar plugins. The ids are in the default sequence.
  readonly arrive: (ids: string) => void;
};

const idsOf = (items: ReadonlyArray<{ readonly id: string }>): string =>
  items.map(({ id }) => id).join(' ');

// Makes the settings of 4 Sidebar plugins with the default sequence a, b, c, d. The other ones are absent.
function open({
  order,
  saved,
  off = [],
}: {
  readonly order?: Json;
  readonly saved?: Json;
  readonly off?: ReadonlyArray<string>;
} = {}): Opened {
  const [present, setPresent] = createSignal<ReadonlyArray<string>>(NAMES);
  const { read, ...rest } = openSettings({
    plugins: () => present().flatMap((id) => PLUGINS.get(id) ?? []),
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
    arrive: (ids) => {
      setPresent(ids.split(' '));
    },
  };
}

describe('the sequence', () => {
  test.each<[string, Json | undefined, Json | undefined, string]>([
    ['is the default with no order', undefined, undefined, 'a b c d'],
    ['puts the Sidebar plugins with no position at the end', ['d', 'b'], undefined, 'd b a c'],
    ['ignores unknown and repeated ids', ['d', 'me.x', 7, 'b', 'd'], undefined, 'd b a c'],
    ['is the default for an empty list', [], undefined, 'a b c d'],
    ['is the default for an incorrect order', 'd c b a', undefined, 'a b c d'],
    ['comes only from the saved order', ['d', 'c'], ['b'], 'b a c d'],
    ['comes from cli.json for an incorrect saved order', ['d'], 'b', 'd a b c'],
    ['ignores unknown and repeated saved ids', undefined, ['c', 'me.x', 'c'], 'c a b d'],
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
    expect(open({ order: ['me.x', 'a', 'a', 7] }).warnings).toEqual([]);
    expect(open({ saved: 'me.x' }).warnings).toEqual([]);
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
  ])('of %s by %i does nothing at an end', async (id, direction) => {
    const order = ['a', 'me.x', 'b', 'c', 'd'];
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

  test('saves each id 1 time, and keeps the other saved settings', async () => {
    const { edit, saved } = open({ saved: ['me.x', 7, 'c', 'me.x'], off: ['later'] });
    edit.sequence.move('c', 1);
    await settleWrites();
    expect(saved()).toEqual({
      'plugins.later.enabled': false,
      order: ['me.x', 'a', 'c', 'b', 'd'],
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

describe('an absent Sidebar plugin', () => {
  // `me.x` is Weather, `a` is Context, and `b` is MCP in the example of the section "Sequence" of
  // https://github.com/a1exk-dev/opencode-status-sidebar/issues/189.
  test('keeps its position when a different one moves', async () => {
    const { edit, saved, listed, arrive } = open({ saved: ['me.x', 'a', 'b'] });
    expect(listed()).toBe('a b c d');
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({ order: ['me.x', 'b', 'a', 'c', 'd'] });
    arrive('a b c d me.x');
    expect(listed()).toBe('me.x b a c d');
  });

  test.each<[string, 1 | -1, ReadonlyArray<string>]>([
    ['a', 1, ['me.x', 'b', 'a', 'me.y', 'c', 'd']],
    ['b', -1, ['b', 'a', 'me.x', 'me.y', 'c', 'd']],
    ['c', -1, ['a', 'me.x', 'c', 'b', 'me.y', 'd']],
  ])('does not count as a step for %s by %i', async (id, direction, order) => {
    const { edit, saved } = open({ saved: ['a', 'me.x', 'b', 'me.y', 'c', 'd'] });
    edit.sequence.move(id, direction);
    await settleWrites();
    expect(saved()).toEqual({ order });
  });

  test('takes its position from order in cli.json when it arrives', () => {
    const { shown, listed, arrive } = open({ order: ['me.x', 'd'] });
    expect(listed()).toBe('d a b c');
    arrive('a b c d me.x');
    expect([shown(), listed()]).toEqual(['me.x d a b c', 'me.x d a b c']);
  });

  test('goes to the end with no position, in the sequence of the arrival', () => {
    const { listed, arrive } = open({ order: ['b'] });
    arrive('a b c d me.x me.y');
    expect(listed()).toBe('b a c d me.x me.y');
    arrive('a b c d me.y');
    arrive('a b c d me.y me.x');
    expect(listed()).toBe('b a c d me.y me.x');
  });

  test('does not move, and the other ones stay', async () => {
    const { edit, saved } = open({ order: ['me.x'] });
    edit.sequence.move('me.x', 1);
    await settleWrites();
    expect(saved()).toEqual({});
  });
});

describe('a move and a move back leave no saved sequence', () => {
  test('with an absent id in order of cli.json', async () => {
    const { edit, saved } = open({ order: ['me.x', 'b'] });
    edit.sequence.move('a', 1);
    await settleWrites();
    expect(saved()).toEqual({ order: ['me.x', 'b', 'c', 'a', 'd'] });
    edit.sequence.move('a', -1);
    await settleWrites();
    expect(saved()).toEqual({});
  });

  test.each(['a b c d', 'a b c d me.x', 'a b c d me.y'])(
    'when only %s stay after the first move',
    async (rest) => {
      const { edit, saved, arrive } = open();
      arrive('a b c d me.x me.y');
      edit.sequence.move('b', 1);
      await settleWrites();
      expect(saved()).toEqual({ order: ['a', 'c', 'b', 'd', 'me.x', 'me.y'] });
      arrive(rest);
      edit.sequence.move('b', -1);
      await settleWrites();
      expect(saved()).toEqual({});
    },
  );

  test.each<[string, ReadonlyArray<1 | -1>]>([
    ['b', [-1, 1]],
    ['a', [1, -1]],
    ['a', [1, 1, -1, -1]],
  ])('when %s moves past an absent id by %j', async (id, directions) => {
    const { edit, saved } = open({ order: ['a', 'me.x', 'b', 'me.y', 'c'] });
    for (const direction of directions) {
      edit.sequence.move(id, direction);
    }
    await settleWrites();
    expect(saved()).toEqual({});
  });

  test.each([
    ['a', [1, -1]],
    ['a', [1, 1, -1, -1]],
  ] as const)(
    'when a different Sidebar plugin arrives after each move of %s by %j',
    async (id, directions) => {
      const { edit, saved, arrive } = open({ order: ['a', 'me.x', 'b'] });
      const arrivals = ['a b c d me.y', 'a b c d me.y me.z'];
      for (const [index, direction] of directions.entries()) {
        edit.sequence.move(id, direction);
        await settleWrites();
        arrive(arrivals[index] ?? 'a b c d me.y me.z');
      }
      expect(saved()).toEqual({});
    },
  );

  test('but a move of a Sidebar plugin that then goes away stays', async () => {
    const { edit, saved, arrive } = open({ order: ['a', 'me.x', 'b'] });
    arrive('a b c d me.x');
    edit.sequence.move('me.x', 1);
    await settleWrites();
    arrive('a b c d');
    edit.sequence.move('d', -1);
    edit.sequence.move('d', 1);
    await settleWrites();
    expect(saved()).toEqual({ order: ['a', 'b', 'me.x', 'c', 'd'] });
  });

  test('when an id of the last start did not arrive again', async () => {
    const { edit, saved } = open({ saved: ['a', 'c', 'b', 'd', 'me.x'] });
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({});
  });

  test('when order in cli.json names the External Sidebar plugin that is present', async () => {
    const { edit, saved, arrive } = open({
      order: ['me.y'],
      saved: ['me.y', 'a', 'c', 'b', 'd', 'me.x'],
    });
    arrive('a b c d me.y');
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({});
  });

  test('but a different position of an absent id stays', async () => {
    const order = ['a', 'me.x', 'b', 'c', 'd'];
    const { edit, saved } = open({ saved: order });
    edit.sequence.move('b', 1);
    await settleWrites();
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({ order });
  });

  test('but the sequence of 2 ids that did not arrive stays', async () => {
    const order = ['a', 'b', 'c', 'd', 'me.y', 'me.x'];
    const { edit, saved } = open({ saved: order });
    edit.sequence.move('b', 1);
    await settleWrites();
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({ order });
  });
});

describe('a move and a move back keep the saved sequence', () => {
  test('of an absent id while a different External Sidebar plugin is present', async () => {
    const order = ['a', 'b', 'c', 'd', 'me.y', 'me.x'];
    const { edit, saved, listed, arrive } = open({ saved: order });
    arrive('a b c d me.y');
    edit.sequence.move('b', 1);
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({ order });
    arrive('a b c d me.x me.y');
    expect(listed()).toBe('a b c d me.y me.x');
  });

  // `z` is a Built-in Sidebar plugin of a newer version, and its default position is not known.
  test.each([
    ['z', 'a b c d'],
    ['z me.x', 'a b c d'],
    ['me.x z', 'a b c d me.x'],
  ])('with %s at the end while %s are present', async (last, present) => {
    const order = [...NAMES, ...last.split(' ')];
    const { edit, saved, arrive } = open({ saved: order });
    arrive(present);
    edit.sequence.move('b', 1);
    edit.sequence.move('b', -1);
    await settleWrites();
    expect(saved()).toEqual({ order });
  });
});

describe('a reset of the sequence', () => {
  test.each<[string, Json | undefined, string]>([
    ['default', undefined, 'a b c d'],
    ['cli.json', ['d'], 'd a b c'],
  ])('gives the sequence of %s', async (place, order, expected) => {
    const { edit, saved, listed } = open({ order, saved: ['c', 'me.x'], off: ['b'] });
    expect(edit.sequence.resetTo).toEqual({ value: expected.split(' '), place });
    edit.sequence.reset();
    await settleWrites();
    expect(listed()).toBe(expected);
    expect(saved()).toEqual({ 'plugins.b.enabled': false });
  });
});
