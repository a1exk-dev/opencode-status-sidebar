// A value of a JSON file with no check of its type.
export type Json =
  | null
  | boolean
  | number
  | string
  | ReadonlyArray<Json>
  | { readonly [name: string]: Json | undefined };

// The options come from `cli.json`, so each value can have any type.
export type RawOptions = { readonly [name: string]: Json | undefined };

// A saved value can win over `cli.json`, so the text does not tell which value applies.
export const optionWarning = (name: string, expected: string): string =>
  `"${name}" must be ${expected}. The Plugin ignores this value in cli.json.`;

const isGroup = (value: Json | undefined): value is RawOptions =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const groupIn = (options: RawOptions, name: string): RawOptions => {
  const group = options[name];
  return isGroup(group) ? group : {};
};

// Gives the options of a Sidebar plugin: `plugins.<id>`. An absent group and an incorrect group have no option.
export const pluginOptions = (options: RawOptions, id: string): RawOptions =>
  groupIn(groupIn(options, 'plugins'), id);

// Gives the warning for a group that is not an object. `name` is `plugins` or `plugins.<id>`.
const groupWarning = (name: string, value: Json | undefined): string | undefined =>
  value === undefined || isGroup(value) ? undefined : optionWarning(name, 'an object');

export const pluginsGroupWarning = (options: RawOptions): string | undefined =>
  groupWarning('plugins', options['plugins']);

export const pluginGroupWarning = (options: RawOptions, id: string): string | undefined =>
  groupWarning(`plugins.${id}`, groupIn(options, 'plugins')[id]);
