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

// The values of the own settings of a Sidebar plugin, by the name of each setting.
export type OwnValues = Readonly<Record<string, SettingValue>>;

// The values of a Sidebar plugin with no own settings.
export type NoValues = Readonly<Record<never, never>>;

// The declaration of the own settings. The name of each setting is also its name in `cli.json`.
export type OwnSettings<Values extends OwnValues = OwnValues> = {
  readonly [Name in keyof Values]: Setting<Values[Name]>;
};

// A function for each own setting. It gives the current value and notifies a Solid reader.
export type OwnReaders<Values extends OwnValues> = {
  readonly [Name in keyof Values]: () => Values[Name];
};

type Common<Value extends SettingValue> = Pick<Setting<Value>, 'label' | 'help' | 'default'>;

export const toggleSetting = (common: Common<boolean>): Setting<boolean> => ({
  ...common,
  values: [true, false],
  expected: 'true or false',
});

const alternatives = new Intl.ListFormat('en', { type: 'disjunction' });

// The values are strings, numbers, or a mix of them. `const` keeps the type of each value, for example `'c' | 'f'`, when an author
// declares the setting inside the call of the register function. `NoInfer` takes the type only from `values`, so the types reject a
// default that is not one of the values.
export const choiceSetting = <const Value extends string | number>(
  input: Common<NoInfer<Value>> & Pick<Setting<Value>, 'values'>,
): Setting<Value> => ({
  ...input,
  expected: alternatives.format(input.values.map((value) => JSON.stringify(value))),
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
