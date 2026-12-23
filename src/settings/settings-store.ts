import type { Host } from '../host.ts';
import { toastFailedWrite } from '../toast.ts';
import type { Json } from './options.ts';

// The saved settings by their flat names, for example `plugins.mcp.enabled`. A different version of the Plugin and an edit of the
// file can save each type of value.
type Saved = Record<string, Json | undefined>;

export type SavedSettingsEditor = {
  // The number of saved values. It notifies a Solid reader.
  readonly changedCount: () => number;
  // Deletes all saved values.
  readonly reset: () => void;
};

export type SettingsStore = {
  // It notifies a Solid reader.
  readonly saved: (name: string) => Json | undefined;
  // The host calls `change` with the newest saved settings, after the writes before it. A `change` of only its own names thus
  // keeps the other settings.
  readonly write: (change: (draft: Saved) => void) => void;
  // All saved values, also those that this version of the Plugin does not know.
  readonly all: SavedSettingsEditor;
};

export function createSettingsStore(
  storage: Host['storage'],
  toast: Host['ui']['toast'],
): SettingsStore {
  const [saved, setSaved] = storage.store<Saved>('settings', { initial: {} });
  const write: SettingsStore['write'] = (change) => {
    toastFailedWrite(setSaved(change), toast, 'the settings');
  };
  return {
    saved: (name) => saved[name],
    write,
    all: {
      changedCount: () => Object.keys(saved).length,
      reset: () => {
        write((draft) => {
          for (const name of Object.keys(draft)) {
            delete draft[name];
          }
        });
      },
    },
  };
}
