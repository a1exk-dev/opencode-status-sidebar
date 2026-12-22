import { createEffect } from 'solid-js';
import type { SessionData } from '../session-data.ts';

// Loads the older messages of a session page after page, up to the start of the session or up to a failed request. It stops
// when the Solid owner ends. More than one caller sends no more requests.
export function loadFullHistory({
  historyState,
  loadOlderMessages,
}: Pick<SessionData, 'historyState' | 'loadOlderMessages'>): void {
  createEffect(() => {
    if (historyState() === 'partial') {
      loadOlderMessages();
    }
  });
}
