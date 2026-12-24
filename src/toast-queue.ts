import type { Host } from './host.ts';
import type { ToastOptions } from './toast.ts';

// opencode draws only 1 toast, and a new toast replaces it. The user can read each toast in this time.
const GAP_MS = 2000;

type TakeNext = () => ToastOptions | undefined;

const noSource: TakeNext = () => undefined;

// All toasts of the Plugin go through one queue, so no toast replaces a different one too early.
export type ToastQueue = {
  // Shows a warning or an error. When it must wait, it waits until it shows, and it shows before the toasts of the source.
  readonly show: Host['ui']['toast']['show'];
  // Sets the source of the other toasts. `takeNext` removes and gives the next toast, or gives undefined when no toast waits.
  readonly setSource: (takeNext: TakeNext) => void;
  // Shows the next toast immediately, or after the current wait.
  readonly update: () => void;
  // Starts a new wait of 2 seconds.
  readonly hold: () => void;
  // Removes each toast that waits and the source.
  readonly stop: () => void;
};

// Shows the toasts with 2 seconds between them.
export function createToastQueue(toast: Host['ui']['toast']): ToastQueue {
  let takeNext = noSource;
  let waiting: ReadonlyArray<ToastOptions> = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const takeWaiting: TakeNext = () => {
    const [first, ...rest] = waiting;
    waiting = rest;
    return first;
  };
  const update = (): void => {
    if (timer !== undefined) {
      return;
    }
    const next = takeWaiting() ?? takeNext();
    if (next !== undefined) {
      toast.show(next);
      hold();
    }
  };
  const hold = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      update();
    }, GAP_MS);
  };
  return {
    show: (options) => {
      // Many writes can fail in a short time. The same error then waits 1 time.
      if (!waiting.some(({ message }) => message === options.message)) {
        waiting = [...waiting, options];
      }
      update();
    },
    setSource: (source) => {
      takeNext = source;
    },
    update,
    hold,
    stop: () => {
      clearTimeout(timer);
      timer = undefined;
      waiting = [];
      takeNext = noSource;
    },
  };
}
