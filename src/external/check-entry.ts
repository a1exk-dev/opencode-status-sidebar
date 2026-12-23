import type { Setting, SettingValue } from '../settings/setting.ts';
import type { EntryPlugin } from './contract.ts';
import { SUPPORTED_VERSIONS } from './contract.ts';
import type { Entry } from './registry.ts';

// The members of an entry and of a setting before the check of their types.
type PluginFields = {
  readonly id?: unknown;
  readonly title?: unknown;
  readonly settings?: unknown;
  readonly create?: unknown;
};
type SettingFields = {
  readonly label?: unknown;
  readonly help?: unknown;
  readonly values?: unknown;
  readonly default?: unknown;
  readonly expected?: unknown;
};

// 2 or more parts with dots between them. The ids of opencode and of the Built-in Sidebar plugins do not agree with it.
const ID = /^(?!opencode\.)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

// The store has flat names, for example `plugins.acme.weather.unit`. A name with a dot can thus be equal to a different one.
const SETTING_NAME = /^[a-z][a-zA-Z0-9]*$/;

// The settings that each Sidebar plugin has.
const SHARED_NAMES = new Set(['enabled', 'startState']);

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isSettingValue = (value: unknown): value is SettingValue =>
  typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string';

const isValueList = (value: unknown): value is ReadonlyArray<SettingValue> =>
  Array.isArray(value) && value.every(isSettingValue);

const isText = (value: unknown): value is string => typeof value === 'string';

const isSettingFields = (value: SettingFields): value is Setting =>
  isText(value.label) &&
  isText(value.help) &&
  isText(value.expected) &&
  isValueList(value.values) &&
  isSettingValue(value.default) &&
  value.values.includes(value.default);

const isCreate = (value: unknown): value is EntryPlugin['create'] => typeof value === 'function';

const isDeclaration = ([name, setting]: readonly [string, unknown]): boolean =>
  SETTING_NAME.test(name) &&
  !SHARED_NAMES.has(name) &&
  isObject(setting) &&
  isSettingFields(setting);

const isSettings = (settings: object): settings is NonNullable<EntryPlugin['settings']> =>
  Object.entries(settings).every(isDeclaration);

// Gives the plugin of the entry, or the name of its first incorrect field.
function readFields({ id, title, settings = {}, create }: PluginFields): EntryPlugin | string {
  if (!isText(id) || !ID.test(id)) {
    return 'id';
  }
  if (!isText(title) || title.trim() === '') {
    return 'title';
  }
  if (!isObject(settings)) {
    return 'settings';
  }
  if (!isCreate(create)) {
    return 'create';
  }
  if (!isSettings(settings)) {
    const incorrect = Object.entries(settings).find((item) => !isDeclaration(item));
    return `settings.${incorrect?.[0] ?? ''}`;
  }
  return { id, title, settings, create };
}

const nameOf = ({ id, title }: PluginFields): string => [id, title].find(isText) ?? 'unknown id';

// Gives the plugin of a correct entry, or the warning for an entry that the Sidebar cannot draw.
export function checkEntry({
  version,
  plugin,
}: Entry): { readonly plugin: EntryPlugin } | { readonly warning: string } {
  const fields: PluginFields = isObject(plugin) ? plugin : {};
  const name = `"${nameOf(fields)}"`;
  // The fields of a different version can have a different form, so the version is first.
  if (version > Math.max(...SUPPORTED_VERSIONS)) {
    return {
      warning: `${name} needs a newer opencode-status-sidebar. Update opencode-status-sidebar.`,
    };
  }
  if (!SUPPORTED_VERSIONS.includes(version)) {
    return {
      warning: `${name} is too old for this opencode-status-sidebar. Update the Plugin that adds ${name}.`,
    };
  }
  const result = readFields(fields);
  return typeof result === 'string'
    ? { warning: `${name} has an incorrect "${result}".` }
    : { plugin: result };
}
