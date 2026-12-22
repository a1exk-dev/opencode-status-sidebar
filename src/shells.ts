import type { Host } from './host.ts';

// A shell that runs in the background of the session on the screen or of one of its subagents.
export type BackgroundShell = {
  readonly shellID: string;
  readonly command: string;
  // The session that started the shell.
  readonly ownerID: string;
  // The agent type of the subagent that started the shell. It is undefined for a shell of the session on the screen, and while
  // opencode does not have the session of the subagent.
  readonly agent: string | undefined;
  // The start in milliseconds.
  readonly started: number;
};

type Source = {
  readonly job?: Host['data']['job'];
  readonly session: Pick<Host['data']['session'], 'get'>;
};

// The list is empty when opencode has no job list. A foreground shell and a `!command` are not in the job list. opencode removes a job at the end of its shell.
export const readShells = (
  { job, session }: Source,
  currentID: string,
): ReadonlyArray<BackgroundShell> =>
  (job?.list?.(currentID) ?? []).flatMap((entry) =>
    entry.kind === 'shell'
      ? [
          {
            shellID: entry.shellID,
            command: entry.command,
            ownerID: entry.sessionID,
            agent: entry.sessionID === currentID ? undefined : session.get(entry.sessionID)?.agent,
            started: entry.time.started,
          },
        ]
      : [],
  );
