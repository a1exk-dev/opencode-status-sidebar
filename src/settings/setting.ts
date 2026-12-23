import type { Json } from './options.ts';

export type SettingValue = boolean | number | string;

// A setting is a list of values with a default. The check of a value and the step to the next value use only this list. A
// new setting thus needs no code for its values.
export type Setting<Value extends SettingValue = SettingValue> = {
  // The name of the setting on the screen.
  readonly label: string;
  // Tells on the screen what the setting does. A row has space for 56 columns.
  readonly help: string;
  // The values in the sequence of the steps.
  readonly values: ReadonlyArray<Value>;
  readonly default: Value;
  // The correct values, for the warning toast. It follows "must be".
  readonly expected: string;
};

type Common<Value extends SettingValue> = Pick<Setting<Value>, 'label' | 'help' | 'default'>;

export const toggleSetting = (common: Common<boolean>): Setting<boolean> => ({
  ...common,
  values: [true, false],
  expected: 'true or false',
});

const alternatives = new Intl.ListFormat('en', { type: 'disjunction' });

export const choiceSetting = <Value extends string>(
  input: Common<Value> & Pick<Setting<Value>, 'values'>,
): Setting<Value> => ({
  ...input,
  expected: alternatives.format(input.values.map((value) => `"${value}"`)),
});

// Gives undefined for a value that the setting does not have. A saved value and an option can have any type.
export const correctValue = <Value extends SettingValue>(
  { values }: Pick<Setting<Value>, 'values'>,
  value: Json | undefined,
): Value | undefined => values.find((item) => item === value);

// Gives the value after or before `value`. The first value follows the last value.
export function stepFrom<Value extends SettingValue>(
  { values }: Pick<Setting<Value>, 'values'>,
  value: Value,
  direction: 1 | -1,
): Value {
  return values.at((values.indexOf(value) + direction) % values.length) ?? value;
}
