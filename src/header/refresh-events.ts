import type { Host } from '../host.ts';

// The events of opencode after which the git state can be different. They come from a checkout, the work of the agent, a
// shell command of the user, and a move of the session. opencode sends no event for the other changes, for example a
// commit in a different terminal.
const REFRESH_EVENTS = [
  'vcs.branch.updated',
  'filesystem.changed',
  'session.tool.success',
  'session.tool.failed',
  'session.shell.ended',
  'session.moved',
  'session.execution.succeeded',
  'session.execution.failed',
  'session.execution.interrupted',
] as const;

// Calls `refresh` after each of the events. There is no filter, because the work in one folder can change the git state
// of a different folder. Gives the function that stops the calls.
export function onRefreshEvent(data: Pick<Host['data'], 'on'>, refresh: () => void): () => void {
  const releases = REFRESH_EVENTS.map((type) => data.on(type, refresh));
  return () => {
    for (const release of releases) {
      release();
    }
  };
}
