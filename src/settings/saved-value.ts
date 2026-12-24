import { isDeepStrictEqual } from 'node:util';
import type { Json } from './options.ts';
import { optionWarning } from './options.ts';
import type { SettingsStore } from './settings-store.ts';

// Tells about a saved value and deletes it.
export type SavedValueEditor<Value> = {
  // Tells if the store has a value, also an incorrect one.
  readonly changed: () => boolean;
  // The value that applies with no saved value, and its place.
  readonly resetTo: { readonly value: Value; readonly place: 'cli.json' | 'default' };
  readonly reset: () => void;
};

export type SavedValue<Value> = {
  // It notifies a Solid reader.
  readonly read: () => Value;
  // Saves the value that `next` gives for the newest value. When `next` gives undefined, nothing changes.
  readonly change: (next: (value: Value) => Value | undefined) => void;
  readonly editor: SavedValueEditor<Value>;
  // The warning for an incorrect option.
  readonly warning: string | undefined;
};

// Finds a value: the saved one, then the `option` of `cli.json`, then the default. The store keeps only a difference from the
// last 2.
export function createSavedValue<Value extends Json>({
  name,
  option,
  store,
  correct,
  defaultValue,
  expected,
  isBase = isDeepStrictEqual,
}: {
  // The name in the store and in the warning.
  readonly name: string;
  readonly option: Json | undefined;
  readonly store: SettingsStore;
  // Gives undefined for an incorrect value.
  readonly correct: (value: Json | undefined) => Value | undefined;
  readonly defaultValue: Value;
  // The correct values, for the warning. It follows "must be".
  readonly expected: string;
  // Tells if a new value is equal to `base`, the value with no saved value. The store does not keep an equal value.
  readonly isBase?: (value: Value, base: Value) => boolean;
}): SavedValue<Value> {
  const fromFile = correct(option);
  const base = fromFile ?? defaultValue;
  const valueFor = (saved: Json | undefined): Value => correct(saved) ?? base;
  return {
    read: () => valueFor(store.saved(name)),
    change: (next) => {
      store.write((draft) => {
        const value = next(valueFor(draft[name]));
        if (value === undefined) {
          return;
        }
        if (isBase(value, base)) {
          delete draft[name];
        } else {
          draft[name] = value;
        }
      });
    },
    editor: {
      changed: () => store.saved(name) !== undefined,
      resetTo: { value: base, place: fromFile === undefined ? 'default' : 'cli.json' },
      reset: () => {
        store.write((draft) => {
          delete draft[name];
        });
      },
    },
    warning:
      option === undefined || fromFile !== undefined ? undefined : optionWarning(name, expected),
  };
}
