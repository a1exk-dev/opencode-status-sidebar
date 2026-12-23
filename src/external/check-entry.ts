import type { OwnSettings, Setting, SettingValue } from '../settings/setting.ts';
import { PLUGIN_SETTINGS } from '../settings/shared-settings.ts';
import type { EntryPlugin } from './contract.ts';
import { SUPPORTED_VERSIONS } from './contract.ts';
import { isExternalID } from './external-id.ts';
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

// The store has flat names, for example `plugins.acme.weather.unit`. A name with a dot can thus be equal to a different one.
const SETTING_NAME = /^[a-z][a-zA-Z0-9]*$/;

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isSettingValue = (value: unknown): value is SettingValue =>
  typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string';

const isValueList = (value: unknown): value is ReadonlyArray<SettingValue> =>
  Array.isArray(value) && value.every(isSettingValue);

const isText = (value: unknown): value is string => typeof value === 'string';

const hasSettingFields = (value: SettingFields): value is Setting =>
  isText(value.label) &&
  isText(value.help) &&
  isText(value.expected) &&
  isValueList(value.values) &&
  isSettingValue(value.default) &&
  value.values.includes(value.default);

const isSetting = (value: unknown): value is Setting => isObject(value) && hasSettingFields(value);

// A setting of an author cannot have the name of a setting that each Sidebar plugin has.
const isSettingName = (name: string): boolean =>
  SETTING_NAME.test(name) && !Object.hasOwn(PLUGIN_SETTINGS, name);

const isCreate = (value: unknown): value is EntryPlugin['create'] => typeof value === 'function';

// The name of the first incorrect field.
type Incorrect = { readonly incorrect: string };

function readSettings(declared: object): { readonly settings: OwnSettings } | Incorrect {
  const settings: Record<string, Setting> = {};
  for (const [name, setting] of Object.entries(declared)) {
    if (!isSettingName(name) || !isSetting(setting)) {
      return { incorrect: `settings.${name}` };
    }
    settings[name] = setting;
  }
  return { settings };
}

function readFields({
  id,
  title,
  settings = {},
  create,
}: PluginFields): { readonly plugin: EntryPlugin } | Incorrect {
  if (!isText(id) || !isExternalID(id)) {
    return { incorrect: 'id' };
  }
  if (!isText(title) || title.trim() === '') {
    return { incorrect: 'title' };
  }
  if (!isObject(settings)) {
    return { incorrect: 'settings' };
  }
  if (!isCreate(create)) {
    return { incorrect: 'create' };
  }
  const result = readSettings(settings);
  return 'incorrect' in result ? result : { plugin: { id, title, ...result, create } };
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
  return 'incorrect' in result
    ? { warning: `${name} has an incorrect "${result.incorrect}".` }
    : result;
}
