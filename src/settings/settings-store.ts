import type { Host } from '../host.ts';
import { toastFailedWrite } from '../toast.ts';
import type { Json } from './options.ts';

// The saved settings by their flat names, for example `plugins.mcp.enabled`. A different version of the Plugin and an edit of the
// file can save each type of value.
type Saved = Record<string, Json | undefined>;

export type SettingsStore = {
  // It notifies a Solid reader.
  readonly saved: (name: string) => Json | undefined;
  // The host calls `change` with the newest saved settings, after the writes before it. A `change` of only its own names thus
  // keeps the other settings.
  readonly write: (change: (draft: Saved) => void) => void;
};

export function createSettingsStore(
  storage: Host['storage'],
  toast: Host['ui']['toast'],
): SettingsStore {
  const [saved, setSaved] = storage.store<Saved>('settings', { initial: {} });
  return {
    saved: (name) => saved[name],
    write: (change) => {
      toastFailedWrite(setSaved(change), toast, 'the settings');
    },
  };
}
