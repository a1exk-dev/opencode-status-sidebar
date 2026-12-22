import type { Host } from './host.ts';

type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];

// opencode draws only 1 toast, and a new toast replaces it. The user can read each toast in this time.
const GAP_MS = 2000;

export type ToastQueue = {
  // Shows the next toast immediately, or after the current wait.
  readonly update: () => void;
  // Starts a new wait of 2 seconds.
  readonly hold: () => void;
  readonly stop: () => void;
};

// Shows the toasts of `takeNext` with 2 seconds between them. `takeNext` removes and gives the next toast, or gives undefined
// when no toast waits.
export function createToastQueue(
  toast: Host['ui']['toast'],
  takeNext: () => ToastOptions | undefined,
): ToastQueue {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };
  const update = (): void => {
    if (timer !== undefined) {
      return;
    }
    const next = takeNext();
    if (next !== undefined) {
      toast.show(next);
      hold();
    }
  };
  const hold = (): void => {
    stop();
    timer = setTimeout(() => {
      timer = undefined;
      update();
    }, GAP_MS);
  };
  return { update, hold, stop };
}
