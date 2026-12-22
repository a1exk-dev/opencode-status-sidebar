import { createStore, produce, unwrap } from 'solid-js/store';
import type { Host } from '../src/host.ts';

export type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];

// The saved value of each store key. Give the same map to 2 fakes to simulate a restart.
export type Stored = Map<string, object>;

// The result of each store write. The host writes the value to disk, and the write rejects when the disk write fails.
export type Write = 'resolves' | 'rejects';

// Like the host, the store reads the saved value at call time and the setter saves the mutated value.
export function fakeStorage(
  stored: Stored = new Map(),
  write: Write = 'resolves',
): Host['storage'] {
  return {
    store: (key, { initial }) => {
      const [value, setValue] = createStore(
        Object.assign(structuredClone(initial), stored.get(key)),
      );
      return [
        value,
        (mutation) => {
          setValue(produce(mutation));
          stored.set(key, structuredClone(unwrap(value)));
          return write === 'resolves' ? Promise.resolve() : Promise.reject(new Error('EACCES'));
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

// Lets the rejection of a store write reach its handler.
export async function settleWrites(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
