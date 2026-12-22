import type { Host, Job } from './host.ts';

// Gives the running background jobs of a session and of each session below it. A foreground shell and a `!command` have no job
// here. opencode marks `data.job` as experimental, so a version of opencode can be without it. The list is then empty, and only
// the shell rows are absent.
export const runningJobs = (
  { job }: Pick<Host['data'], 'job'>,
  sessionID: string,
): ReadonlyArray<Job> => job?.list(sessionID) ?? [];
