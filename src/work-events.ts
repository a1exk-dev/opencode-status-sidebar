import { createEffect, createRoot } from 'solid-js';
import type { ExecutionEvent, Host, Job, ShellExitedEvent } from './host.ts';
import { isText } from './is-text.ts';
import { releaseAll } from './release-all.ts';
import type { SessionFamily } from './session-family.ts';
import { runDuration, runStart } from './subagent-facts.ts';
import type { SubagentText } from './subagent-text.ts';

// A start or an end of a subagent or of a background shell, from each session family.
export type WorkEvent = {
  readonly kind: 'subagent' | 'shell';
  // The session of the subagent, or the shell.
  readonly id: string;
  readonly familyID: string;
  // The agent of the subagent, or `Shell`.
  readonly label: string;
  // The name of the subagent, or the command.
  readonly name: string;
} & (
  | { readonly type: 'start' | 'stop' }
  // The time of the run in milliseconds. It is undefined when the start is not known.
  | { readonly type: 'finish'; readonly duration: number | undefined }
  // The cause of a failed shell. opencode shows the error of a failed subagent.
  | { readonly type: 'failure'; readonly cause?: string }
);

type WorkResult = WorkEvent extends infer Event
  ? Event extends WorkEvent
    ? Omit<Event, 'kind' | 'id' | 'familyID' | 'label' | 'name'>
    : never
  : never;

type Shell = {
  readonly ownerID: string;
  readonly command: string;
  // The time of the start event. For a shell that ran before the Plugin started, it is the start of the command.
  readonly started: number;
};
type ShellJob = Extract<Job, { kind: 'shell' }>;

const fromJob = ({ sessionID, command, time }: ShellJob): Shell => ({
  ownerID: sessionID,
  command,
  started: time.started,
});

function shellResult({ created, data }: ShellExitedEvent, started: number): WorkResult {
  if (data.status === 'killed') {
    return { type: 'stop' };
  }
  if (data.status === 'timeout') {
    return { type: 'failure', cause: 'timeout' };
  }
  return data.exit === undefined || data.exit === 0
    ? { type: 'finish', duration: created - started }
    : { type: 'failure', cause: `exit code ${data.exit}` };
}

type Sources = {
  readonly family: Pick<SessionFamily, 'familyOf' | 'shownJobs'>;
  // Gives undefined for a main session.
  readonly textOf: (sessionID: string) => SubagentText | undefined;
};

type Watch = (
  data: Pick<Host['data'], 'on'> & { readonly session: Pick<Host['data']['session'], 'get'> },
  sources: Sources,
  onEvent: (event: WorkEvent) => void,
) => () => void;

const watchSubagents: Watch = (data, { family, textOf }, onEvent) => {
  // The start of each run that the Plugin saw.
  const starts = new Map<string, number>();
  const send = (sessionID: string, result: WorkResult): void => {
    const subagent = textOf(sessionID);
    if (subagent !== undefined) {
      onEvent({
        kind: 'subagent',
        id: sessionID,
        familyID: family.familyOf(sessionID),
        label: subagent.agent,
        name: subagent.name,
        ...result,
      });
    }
  };
  const startOf = (sessionID: string): number | undefined => {
    const time = data.session.get(sessionID)?.time;
    return starts.get(sessionID) ?? (time && runStart(time));
  };
  const onEnd =
    (toResult: (event: ExecutionEvent) => WorkResult) =>
    (event: ExecutionEvent): void => {
      const { sessionID } = event.data;
      send(sessionID, toResult(event));
      starts.delete(sessionID);
    };
  return releaseAll([
    data.on('session.execution.started', ({ created, data: { sessionID } }) => {
      starts.set(sessionID, created);
      send(sessionID, { type: 'start' });
    }),
    data.on(
      'session.execution.succeeded',
      onEnd(({ created, data: { sessionID } }) => ({
        type: 'finish',
        duration: runDuration(startOf(sessionID), created),
      })),
    ),
    data.on(
      'session.execution.failed',
      onEnd(() => ({ type: 'failure' })),
    ),
    data.on(
      'session.execution.interrupted',
      onEnd(() => ({ type: 'stop' })),
    ),
  ]);
};

const watchShells: Watch = (data, { family }, onEvent) => {
  // The background shells that the Plugin saw start. The end event of a shell has no command and no start.
  const shells = new Map<string, Shell>();
  const send = (id: string, { ownerID, command }: Shell, result: WorkResult): void => {
    onEvent({
      kind: 'shell',
      id,
      familyID: family.familyOf(ownerID),
      label: 'Shell',
      name: command,
      ...result,
    });
  };
  const add = (id: string, shell: Shell): void => {
    // opencode can send 2 or more `running` events for 1 job.
    if (!shells.has(id)) {
      shells.set(id, shell);
      send(id, shell, { type: 'start' });
    }
  };
  // The shells of the job list. A shell that ran before the Plugin started has no start event. opencode can remove its job
  // before the end event, so the Plugin keeps a copy.
  const listed = new Map<string, Shell>();
  const stopCopies = createRoot((dispose) => {
    createEffect(() => {
      for (const job of family.shownJobs()) {
        if (job.kind === 'shell' && !listed.has(job.shellID)) {
          listed.set(job.shellID, fromJob(job));
        }
      }
    });
    return dispose;
  });
  return releaseAll([
    stopCopies,
    // A very short background shell ends before its job is `running`, so only this event gives its command.
    data.on('shell.created', ({ created, data: { info } }) => {
      const { sessionID, background } = info.metadata;
      if (background === true && isText(sessionID)) {
        add(info.id, { ownerID: sessionID, command: info.command, started: created });
      }
    }),
    // A foreground shell has a `running` job only after it moves to the background.
    data.on('experimental.job.updated', ({ created, data: { info } }) => {
      if (info.kind === 'shell' && info.status === 'running') {
        add(info.shellID, { ...fromJob(info), started: created });
      }
    }),
    data.on('shell.exited', (event) => {
      const { id, status } = event.data;
      const shell = shells.get(id) ?? listed.get(id);
      if (shell !== undefined && status !== 'running') {
        send(id, shell, shellResult(event, shell.started));
        shells.delete(id);
        listed.delete(id);
      }
    }),
  ]);
};

// Calls `onEvent` for each start and each end until the Plugin calls the result.
export const watchWork: Watch = (data, sources, onEvent) =>
  releaseAll([watchSubagents(data, sources, onEvent), watchShells(data, sources, onEvent)]);
