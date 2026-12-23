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

// Gives the sequence from only one place, and does not mix the places. `known` gives the known ids. The saved list also keeps the
// ids of the absent Sidebar plugins.
export function createSequence(
  known: () => Ids,
  { option, store }: { readonly option: Json | undefined; readonly store: SettingsStore },
): Sequence {
  const complete = (list: Ids): Ids => [...new Set([...list, ...known()])];
  const { read, change, editor, warning } = createSavedValue<Ids>({
    name: 'order',
    option,
    store,
    correct: (value) =>
      isList(value) ? value.filter((item): item is string => typeof item === 'string') : undefined,
    defaultValue: [],
    expected: 'a list of Sidebar plugin ids',
  });
  const shown = (): Ids => {
    const ids = known();
    return complete(read()).filter((id) => ids.includes(id));
  };
  return {
    read: shown,
    editor: {
      ...editor,
      move: (id, direction) => {
        change((list) => {
          const next = shown()[shown().indexOf(id) + direction];
          if (next === undefined) return undefined;
          const rest = complete(list).filter((item) => item !== id);
          return rest.toSpliced(rest.indexOf(next) + (direction === 1 ? 1 : 0), 0, id);
        });
      },
    },
    warning,
  };
}
