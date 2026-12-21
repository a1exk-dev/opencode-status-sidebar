import type { Host } from '../../host.ts';
import { toastFailedWrite } from '../../toast.ts';
import type { Folded } from './section.ts';

export type FoldState = {
  readonly folded: () => Folded;
  readonly toggle: (id: string, folded: boolean) => void;
};

// The fold state of each Section id. The store is Plugin-level, so the fold state stays after a restart and in
// each project.
export function foldState(storage: Host['storage'], toast: Host['ui']['toast']): FoldState {
  const [folded, setFolded] = storage.store<Record<string, boolean>>('folded', { initial: {} });
  return {
    folded: () => folded,
    toggle: (id, next) => {
      const write = setFolded((draft) => {
        draft[id] = next;
      });
      toastFailedWrite(write, toast, 'the fold state');
    },
  };
}
