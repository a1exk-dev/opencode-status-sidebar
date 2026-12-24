import { runWithOwner } from 'solid-js';
import type { Host } from '../host.ts';
import { PLUGIN_ID } from '../rpc.ts';
import type { SettingsKey } from './settings-key.ts';
import type { SettingsView } from './settings-view.tsx';

// Adds 1 command that opens the settings view: the slash command, the palette entry, and the key. opencode removes the command
// when the Plugin stops.
export function addSettingsCommand(
  keymap: Pick<Host['keymap'], 'layer' | 'mode'>,
  view: SettingsView,
  key: SettingsKey['key'],
): void {
  const pressKey = (): void => {
    if (view.isOpen()) {
      view.close();
    } else if (keymap.mode.current() !== 'modal') {
      view.open();
    }
  };
  const layer: Parameters<typeof keymap.layer>[0] = () => ({
    // The key then also works in the session of a subagent and while the settings view is open.
    mode: 'global',
    commands: [
      {
        id: `${PLUGIN_ID}.settings`,
        title: 'Status sidebar settings',
        description: 'Open the settings of opencode-status-sidebar',
        group: 'Status sidebar',
        palette: true,
        slash: { name: 'status-sidebar' },
        bind: key,
        run: (_input, event) => {
          // Only a key gives an event. The palette is also a dialog, so the mode `modal` must not stop its entry.
          if (event === undefined) {
            view.open();
          } else {
            pressKey();
          }
        },
      },
    ],
  });
  // `layer` reads a Solid context of opencode from the current owner. The root of the Plugin does not have this context. With no
  // owner, opencode uses its own one.
  runWithOwner(null, () => {
    keymap.layer(layer);
  });
}
