import type { Host } from './host.ts';
import { TOAST_TITLE, toastFailedWrite } from './toast.ts';

const FIRST_RUN_MESSAGE =
  'To remove the built-in Sections of the sidebar, add "-opencode.sidebar.*" to "plugins" in cli.json.';

// The Plugin cannot read cli.json, so it shows the entry one time, also to a user who already added it.
// The flag is in storage.store, so a restart of opencode does not show the toast again.
export function showFirstRunToast(storage: Host['storage'], toast: Host['ui']['toast']): void {
  const [state, setState] = storage.store('first-run', { initial: { shown: false } });
  if (state.shown) {
    return;
  }
  toast.show({ variant: 'info', title: TOAST_TITLE, message: FIRST_RUN_MESSAGE });
  const write = setState((draft) => {
    draft.shown = true;
  });
  toastFailedWrite(write, toast, 'the first-run flag');
}
