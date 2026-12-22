import { createEffect, createRoot, on } from 'solid-js';
import type { Host } from './host.ts';
import type { TrackedSubagents } from './tracked-subagents.ts';

type Router = Pick<Host['ui']['router'], 'current'>;

const shownSession = (router: Router): string | undefined => {
  const route = router.current();
  return route.type === 'session' ? route.sessionID : undefined;
};

// Calls `onChange` when a page with no session or a session of a different family comes on the screen. Gives the function that
// stops it.
export const watchFamilyChange = (
  router: Router,
  { familyOf, shownFamily }: Pick<TrackedSubagents, 'familyOf' | 'shownFamily'>,
  onChange: () => void,
): (() => void) =>
  createRoot((dispose) => {
    // It follows the session and not the family, because the family gets a different ID when opencode loads a parent session.
    createEffect(
      on(
        () => shownSession(router),
        (_sessionID, previous: string | undefined) => {
          if (previous !== undefined && familyOf(previous) !== shownFamily()) {
            onChange();
          }
        },
      ),
    );
    return dispose;
  });
