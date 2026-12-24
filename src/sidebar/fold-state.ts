import { createEffect, createSignal } from 'solid-js';
import type { Host } from '../host.ts';
import type { SettingsReader } from '../settings/settings.ts';
import type { StartState } from '../settings/shared-settings.ts';
import { toastFailedWrite } from '../toast.ts';

// The saved fold state of each Sidebar plugin id. A Sidebar plugin with no saved fold state is expanded.
export type Folded = Readonly<Record<string, boolean>>;

export type FoldState = {
  // Tells if the Sidebar plugin is folded in the session. It notifies a Solid reader.
  readonly folded: (sessionID: string, id: string) => boolean;
  readonly toggle: (sessionID: string, id: string, folded: boolean) => void;
};

// The fold state that a click gave to a Sidebar plugin in one session family.
type Click = {
  readonly id: string;
  // The sessions of the family at the time of the click. opencode can load or drop a session of the family later, so no single
  // session names the family.
  readonly sessions: ReadonlySet<string>;
  readonly folded: boolean;
};

// The fold state of each Sidebar plugin id. With the start state `last`, a Plugin-level store keeps it, so it stays after a
// restart and in each project. With a different start state, the memory keeps the clicks of each session family. Call it in a
// Solid owner, which ends the reaction to a change of a start state.
export function foldState(
  {
    data: { session },
    storage,
    ui: { toast },
  }: {
    readonly data: { readonly session: Pick<Host['data']['session'], 'family'> };
    readonly storage: Host['storage'];
    readonly ui: { readonly toast: Host['ui']['toast'] };
  },
  startStates: SettingsReader<unknown>['startStates'],
): FoldState {
  const [saved, setSaved] = storage.store<Record<string, boolean>>('folded', { initial: {} });
  const [clicks, setClicks] = createSignal<ReadonlyArray<Click>>([]);
  // The last start state of each Sidebar plugin. It also keeps the absent ones, so the clicks stay after a hot reload.
  const known = new Map<string, StartState>();
  createEffect(() => {
    for (const [id, read] of startStates()) {
      const startState = read();
      const before = known.get(id);
      known.set(id, startState);
      // A change of the saved setting can give the same start state again. The clicks then stay.
      if (before !== undefined && before !== startState) {
        setClicks((all) => all.filter((click) => click.id !== id));
      }
    }
  });
  const startStateOf = (id: string): StartState => startStates().get(id)?.() ?? 'last';
  // The family can be empty for a session that opencode does not have.
  const familyOf = (sessionID: string): ReadonlyArray<string> => [
    sessionID,
    ...session.family(sessionID),
  ];
  const isIn = ({ sessions }: Click, family: ReadonlyArray<string>): boolean =>
    family.some((sessionID) => sessions.has(sessionID));
  return {
    folded: (sessionID, id) => {
      const startState = startStateOf(id);
      if (startState === 'last') {
        return saved[id] ?? false;
      }
      const own = clicks().filter((click) => click.id === id);
      const family = own.length === 0 ? [] : familyOf(sessionID);
      return own.find((click) => isIn(click, family))?.folded ?? startState === 'folded';
    },
    toggle: (sessionID, id, folded) => {
      if (startStateOf(id) === 'last') {
        const write = setSaved((draft) => {
          draft[id] = folded;
        });
        toastFailedWrite(write, toast, 'the fold state');
        return;
      }
      const family = familyOf(sessionID);
      setClicks((all) => [
        { id, sessions: new Set(family), folded },
        ...all.filter((click) => click.id !== id || !isIn(click, family)),
      ]);
    },
  };
}
