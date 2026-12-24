import { createStore, reconcile } from 'solid-js/store';
import type { Host } from '../src/host.ts';

export type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];

// The saved value of each store key. Give the same map to 2 fakes to simulate a restart.
export type Stored = Map<string, object>;

// The result of each store write. The host writes the value to disk, and the write rejects when the disk write fails.
export type Write = 'resolves' | 'rejects';

// Like the host, each write waits for the writes before it, and then changes the newest saved value. The stores of a key show the
// new value only after the write. A failed write changes nothing.
export function fakeStorage(
  stored: Stored = new Map(),
  write: Write = 'resolves',
): Host['storage'] {
  const refreshes = new Set<() => void>();
  let last = Promise.resolve();
  return {
    store: (key, { initial }) => {
      const read = (): typeof initial =>
        Object.assign(structuredClone(initial), structuredClone(stored.get(key)));
      const [value, setValue] = createStore(read());
      refreshes.add(() => {
        setValue(reconcile(read()));
      });
      return [
        value,
        (mutation) => {
          const result = last.then(() => {
            if (write === 'rejects') {
              throw new Error('EACCES');
            }
            const next = read();
            mutation(next);
            stored.set(key, next);
            for (const refresh of refreshes) {
              refresh();
            }
          });
          last = result.catch(() => undefined);
          return result;
        },
      ];
    },
  };
}

// Records each toast that the Plugin shows.
export function fakeToast(): { toast: Host['ui']['toast']; toasts: Array<ToastOptions> } {
  const toasts: Array<ToastOptions> = [];
  return {
    toast: {
      show: (options) => {
        toasts.push(options);
      },
    },
    toasts,
  };
}

// Lets each store write end, and lets a rejection reach its handler.
export async function settleWrites(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
