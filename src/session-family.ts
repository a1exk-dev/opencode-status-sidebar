import { createEffect, createRoot, on } from 'solid-js';
import type { Host, Job } from './host.ts';
import type { KnownSubagents } from './known-subagents.ts';
import { runningJobs } from './running-jobs.ts';

// A session family is a main session and its subagents of each level. The ID of the main session names it.
export type SessionFamily = {
  // The family of a session.
  readonly familyOf: (sessionID: string) => string;
  // The family of the current session. It is undefined while no session is on the screen.
  readonly shownFamily: () => string | undefined;
  // The running background jobs of the family of the current session.
  readonly shownJobs: () => ReadonlyArray<Job>;
  // Calls `onChange` when a page with no session or a session of a different family comes on the screen. Gives the function that
  // stops it.
  readonly watch: (onChange: () => void) => () => void;
};

export function createSessionFamily(
  {
    data,
    ui: { router },
  }: {
    readonly data: Pick<Host['data'], 'job'> & {
      readonly session: Pick<Host['data']['session'], 'get'>;
    };
    readonly ui: { readonly router: Pick<Host['ui']['router'], 'current'> };
  },
  known: Pick<KnownSubagents, 'get'>,
): SessionFamily {
  const currentSession = (): string | undefined => {
    const route = router.current();
    return route.type === 'session' ? route.sessionID : undefined;
  };
  // The highest session above a session that the Plugin can find.
  const topOf = (sessionID: string): string => {
    const parentID = known.get(sessionID)?.parentID ?? data.session.get(sessionID)?.parentID;
    return parentID === undefined ? sessionID : topOf(parentID);
  };
  const shownFamily = (): string | undefined => {
    const current = currentSession();
    return current === undefined ? undefined : topOf(current);
  };
  const shownJobs = (): ReadonlyArray<Job> => {
    const family = shownFamily();
    return family === undefined ? [] : runningJobs(data, family);
  };
  const familyOf = (sessionID: string): string => {
    const top = topOf(sessionID);
    // After a resume, opencode can have the job of a nested subagent without the sessions above it. `top` is then a subagent and
    // not the main session. A job in the list of the current family tells that `top` belongs to that family.
    const isShown = shownJobs().some(
      (job) => job.sessionID === top || (job.kind === 'subagent' && job.childSessionID === top),
    );
    return (isShown ? shownFamily() : undefined) ?? top;
  };
  return {
    familyOf,
    shownFamily,
    shownJobs,
    watch: (onChange) =>
      createRoot((dispose) => {
        // It follows the session and not the family, because the family gets a different ID when opencode loads a parent session.
        createEffect(
          on(currentSession, (_sessionID, previous: string | undefined) => {
            if (previous !== undefined && familyOf(previous) !== shownFamily()) {
              onChange();
            }
          }),
        );
        return dispose;
      }),
  };
}
