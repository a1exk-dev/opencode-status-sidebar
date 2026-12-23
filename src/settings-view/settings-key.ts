import type { Json } from '../settings/options.ts';
import { optionWarning } from '../settings/options.ts';

const DEFAULT_KEY = '<leader>k';

// The user types in the prompt with each other key, so only these keys are correct. The text after the modifiers is the name of
// the key.
const LEADER_KEY = /^<leader>\S+$/iu;
const MODIFIER_KEY =
  /^(?:shift\+)*(?:ctrl|alt|super)\+(?:(?:ctrl|alt|super|shift)\+)*(?!(?:ctrl|alt|super|shift)\+)\S+$/iu;

// opencode reads a comma as the start of a second key for the same command.
const isCorrect = (value: string): boolean =>
  value
    .split(',')
    .map((key) => key.trim())
    .every((key) => LEADER_KEY.test(key) || MODIFIER_KEY.test(key));

export type SettingsKey = {
  // `false` is no key.
  readonly key: string | false;
  // The warning for an incorrect option.
  readonly warning: string | undefined;
};

// Reads the option `settingsKey`. No saved value replaces it.
export function readSettingsKey(option: Json | undefined): SettingsKey {
  if (option === undefined) {
    return { key: DEFAULT_KEY, warning: undefined };
  }
  if (option === false || (typeof option === 'string' && isCorrect(option))) {
    return { key: option, warning: undefined };
  }
  return {
    key: DEFAULT_KEY,
    warning: optionWarning('settingsKey', 'a key with <leader>, ctrl, alt, or super, or false'),
  };
}
