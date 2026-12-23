import type { Json } from './options.ts';
import { optionWarning } from './options.ts';
import type { SettingsStore } from './settings-store.ts';

// The name in the store and in `cli.json`.
const NAME = 'order';

type Ids = ReadonlyArray<string>;

// Changes the sequence of the Sidebar plugins.
export type SequenceEditor = {
  // Tells if the store has a sequence, also an incorrect one.
  readonly changed: () => boolean;
  // The sequence that applies with no saved sequence, and its place.
  readonly resetTo: { readonly value: Ids; readonly place: 'cli.json' | 'default' };
  // Moves a Sidebar plugin 1 step up (-1) or down (1). It does nothing past each end.
  readonly move: (id: string, direction: 1 | -1) => void;
  readonly reset: () => void;
};

export type Sequence = {
  // The id of each Sidebar plugin, also of one that is off. It notifies a Solid reader.
  readonly read: () => Ids;
  readonly editor: SequenceEditor;
  // The warning for an incorrect option.
  readonly warning: string | undefined;
};

const isList = (value: Json | undefined): value is ReadonlyArray<Json> => Array.isArray(value);

// Finds the sequence: the saved one, then the `option` of `cli.json`, then the default. It uses only one of them and does not
// mix them. `defaults` are the known ids.
export function createSequence(
  defaults: Ids,
  { option, store }: { readonly option: Json | undefined; readonly store: SettingsStore },
): Sequence {
  // Gives each known id 1 time. An id that the list does not name goes to the end.
  const complete = (list: ReadonlyArray<Json>): Ids => {
    const named = list.flatMap((item) => defaults.find((id) => id === item) ?? []);
    return [...new Set([...named, ...defaults])];
  };
  const base = isList(option) ? complete(option) : defaults;
  const sequenceFor = (saved: Json | undefined): Ids => (isList(saved) ? complete(saved) : base);
  return {
    read: () => sequenceFor(store.saved(NAME)),
    editor: {
      changed: () => store.saved(NAME) !== undefined,
      resetTo: { value: base, place: isList(option) ? 'cli.json' : 'default' },
      move: (id, direction) => {
        store.write((draft) => {
          const next = [...sequenceFor(draft[NAME])];
          const from = next.indexOf(id);
          const to = from + direction;
          if (from === -1 || to < 0 || to >= next.length) {
            return;
          }
          next.splice(from, 1);
          next.splice(to, 0, id);
          if (next.every((item, index) => item === base[index])) {
            delete draft[NAME];
          } else {
            draft[NAME] = next;
          }
        });
      },
      reset: () => {
        store.write((draft) => {
          delete draft[NAME];
        });
      },
    },
    warning:
      option === undefined || isList(option)
        ? undefined
        : optionWarning(NAME, 'a list of Sidebar plugin ids'),
  };
}
