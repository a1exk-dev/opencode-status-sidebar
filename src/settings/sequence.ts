import type { Json } from './options.ts';
import type { SavedValue, SavedValueEditor } from './saved-value.ts';
import { createSavedValue } from './saved-value.ts';
import type { SettingsStore } from './settings-store.ts';

type Ids = ReadonlyArray<string>;

// Changes the sequence of the Sidebar plugins.
export type SequenceEditor = SavedValueEditor<Ids> & {
  // Moves a Sidebar plugin 1 step up (-1) or down (1). It does nothing past each end.
  readonly move: (id: string, direction: 1 | -1) => void;
};

// `read` gives the id of each Sidebar plugin, also of one that is off.
export type Sequence = Pick<SavedValue<Ids>, 'read' | 'warning'> & {
  readonly editor: SequenceEditor;
};

const isList = (value: Json | undefined): value is ReadonlyArray<Json> => Array.isArray(value);

// Gives the sequence from only one place, and does not mix the places. `defaults` are the known ids.
export function createSequence(
  defaults: Ids,
  { option, store }: { readonly option: Json | undefined; readonly store: SettingsStore },
): Sequence {
  // Gives each known id 1 time. An id that the list does not name goes to the end.
  const complete = (list: ReadonlyArray<Json>): Ids => {
    const named = list.flatMap((item) => defaults.find((id) => id === item) ?? []);
    return [...new Set([...named, ...defaults])];
  };
  const { read, change, editor, warning } = createSavedValue<Ids>({
    name: 'order',
    option,
    store,
    correct: (value) => (isList(value) ? complete(value) : undefined),
    defaultValue: defaults,
    expected: 'a list of Sidebar plugin ids',
  });
  return {
    read,
    editor: {
      ...editor,
      move: (id, direction) => {
        change((ids) => {
          const from = ids.indexOf(id);
          const to = from + direction;
          return to < 0 || to >= ids.length
            ? undefined
            : ids.toSpliced(from, 1).toSpliced(to, 0, id);
        });
      },
    },
    warning,
  };
}
