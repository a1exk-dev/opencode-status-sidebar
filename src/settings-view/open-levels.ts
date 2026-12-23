import { createRenderEffect, createSignal } from 'solid-js';
import type { Level, OpenLevel } from './level.ts';

// A level that the user opened, with its selected row.
export type LevelState = {
  readonly level: Level;
  readonly selectedID: () => string | undefined;
  readonly select: (id: string | undefined) => void;
};

// The level on the screen and the levels above it. opencode has no stack of dialogs, so one dialog shows all levels.
export type OpenLevels = {
  // From the top level to the current one. Each item stays the same object while its level is open.
  readonly all: () => ReadonlyArray<LevelState>;
  readonly current: () => LevelState | undefined;
  // Goes 1 level back. It gives false at the top level.
  readonly back: () => boolean;
};

const createLevelState = (level: Level): LevelState => {
  const [selectedID, select] = createSignal(level.rows()[0]?.id);
  return { level, selectedID, select };
};

// `top` gives the top level. It gets the function that opens a level below the current one. Call it in a Solid owner, which ends the
// reaction to a level that goes away.
export function createOpenLevels(top: (open: OpenLevel) => Level): OpenLevels {
  const open: OpenLevel = (level) => {
    setAll((levels) => [...levels, createLevelState(level)]);
  };
  const [all, setAll] = createSignal<ReadonlyArray<LevelState>>([createLevelState(top(open))]);
  // A closed level stays closed when its subject returns, so this changes the signal and does not only hide the level.
  createRenderEffect(() => {
    const gone = all().findIndex(({ level }) => level.isPresent?.() === false);
    if (gone !== -1) {
      setAll((levels) => levels.slice(0, gone));
    }
  });
  return {
    all,
    current: () => all().at(-1),
    back: () => {
      if (all().length === 1) {
        return false;
      }
      setAll((levels) => levels.slice(0, -1));
      return true;
    },
  };
}
