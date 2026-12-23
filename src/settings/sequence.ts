import { isDeepStrictEqual } from 'node:util';
import { createMemo } from 'solid-js';
import type { Json } from './options.ts';
import type { SavedValue, SavedValueEditor } from './saved-value.ts';
import { createSavedValue } from './saved-value.ts';
import type { SettingsStore } from './settings-store.ts';

type Ids = ReadonlyArray<string>;

// Changes the sequence of the Sidebar plugins.
export type SequenceEditor = SavedValueEditor<Ids> & {
  // Moves a Sidebar plugin directly before (-1) or after (1) the next present Sidebar plugin. It does nothing past each end.
  readonly move: (id: string, direction: 1 | -1) => void;
};

// `read` gives the id of each present Sidebar plugin, also of one that is off.
export type Sequence = Pick<SavedValue<Ids>, 'read' | 'warning'> & {
  readonly editor: SequenceEditor;
};

const idsOf = (value: Json | undefined): Ids | undefined =>
  Array.isArray(value) ? value.filter((item) => typeof item === 'string') : undefined;

// Gives each id 1 time. The ids of `rest` that `list` does not name go to the end.
const complete = (list: Ids, rest: Ids): Ids => [...new Set([...list, ...rest])];

// Gives `present`, with each other id of `before` after the id that it followed in `before`.
const withAbsent = (present: Ids, before: Ids): Ids =>
  before.reduce((ids, id, index) => {
    const previous = before[index - 1];
    const at = previous === undefined ? 0 : ids.indexOf(previous) + 1;
    return ids.includes(id) ? ids : ids.toSpliced(at, 0, id);
  }, present);

// Gives the sequence from only one place, and does not mix the places. `present` gives the ids of the present Sidebar plugins in
// the default sequence. The saved sequence also keeps the absent ids, so a Sidebar plugin returns to its position. Call it
// in a Solid owner.
export function createSequence(
  present: () => Ids,
  { option, store }: { readonly option: Json | undefined; readonly store: SettingsStore },
): Sequence {
  // The default sequence of each id that arrived after the start, also of those that went away.
  const arrived = createMemo<Ids>((before) => withAbsent(present(), before), []);
  // `base` is the list of `cli.json`, or an empty list.
  const isBase = (list: Ids, base: Ids): boolean => {
    const known = complete(base, arrived());
    const unknown = list.filter((id) => !known.includes(id));
    // Nothing tells the default sequence of 2 ids that did not arrive. The user can have moved them, so the list stays.
    return unknown.length < 2 && isDeepStrictEqual(list, [...known, ...unknown]);
  };
  const { read, change, editor, warning } = createSavedValue<Ids>({
    name: 'order',
    option,
    store,
    correct: idsOf,
    defaultValue: [],
    expected: 'a list of Sidebar plugin ids',
    isBase,
  });
  const presentIn = (list: Ids): Ids => {
    const ids = present();
    return complete(list, ids).filter((id) => ids.includes(id));
  };
  // The moves of this start that a move back can undo, from the oldest to the newest.
  const moves: Array<{ readonly before: Ids; readonly after: Ids }> = [];
  // Records the move from `before` to `after` and gives the new list. A move past an absent id and a move back put that id on a
  // different side. Thus a move back gives the list before the move.
  const undoOrRecord = (before: Ids, after: Ids): Ids => {
    const last = moves.pop();
    if (last !== undefined && isDeepStrictEqual(last.after, before)) {
      if (isDeepStrictEqual(presentIn(last.before), presentIn(after))) {
        return last.before;
      }
      moves.push(last);
    } else {
      moves.length = 0;
    }
    moves.push({ before, after });
    return after;
  };
  return {
    read: () => presentIn(read()),
    editor: {
      changed: editor.changed,
      reset: editor.reset,
      get resetTo(): SequenceEditor['resetTo'] {
        const { value, place } = editor.resetTo;
        return { value: presentIn(value), place };
      },
      move: (id, direction) => {
        change((list) => {
          const shown = presentIn(list);
          const from = shown.indexOf(id);
          const next = shown[from + direction];
          // The Sidebar plugin can go away before the write.
          if (from === -1 || next === undefined) {
            return undefined;
          }
          const all = complete(list, arrived());
          const others = all.filter((item) => item !== id);
          const to = others.indexOf(next) + (direction === 1 ? 1 : 0);
          return undoOrRecord(all, others.toSpliced(to, 0, id));
        });
      },
    },
    warning,
  };
}
