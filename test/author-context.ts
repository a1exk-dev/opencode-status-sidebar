import type { Plugin } from '@opencode/plugin/tui';
import { createRoot, getOwner } from 'solid-js';
import { fakeToast } from './fakes.ts';

type Layer = Parameters<Plugin.Context['keymap']['layer']>[0];

export type AuthorContext = {
  readonly context: Plugin.Context;
  // Ends each keymap layer, as opencode does when the Plugin of the author ends.
  readonly end: () => void;
  // The toasts that the code of the author showed.
  readonly toasts: ReturnType<typeof fakeToast>['toasts'];
};

// A fake Plugin Context of an author. `name` is in its options, so that a test can tell which Plugin Context it has.
export function authorContext(name = 'author'): AuthorContext {
  const ends = new Set<() => void>();
  const { toast, toasts } = fakeToast();
  const fake: Pick<Plugin.Context, 'options'> & {
    readonly ui: Pick<Plugin.Context['ui'], 'toast'>;
    readonly keymap: Pick<Plugin.Context['keymap'], 'layer'>;
  } = {
    options: { name },
    ui: { toast },
    keymap: {
      // opencode calls the function 1 time with no Solid owner to validate the commands, and then in the owner of the layer.
      layer: (factory: Layer) => {
        if (getOwner() !== null) {
          throw new Error('Keymap.Provider is missing');
        }
        factory();
        createRoot((stop) => {
          ends.add(stop);
          factory();
        });
      },
    },
  };
  return {
    // The register function gives the full type to `usePlugin()`, but no test reads a different member.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    context: fake as Plugin.Context,
    end: () => {
      for (const stop of ends) {
        stop();
      }
      ends.clear();
    },
    toasts,
  };
}
