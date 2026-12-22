import type { Host, Job } from './host.ts';
import { releaseAll } from './release-all.ts';

// The name of a subagent and the label of its agent, for example `General`.
type SubagentText = { readonly name: string; readonly agent: string };

export type TrackedSubagents = {
  // Gives undefined for a main session.
  readonly find: (sessionID: string) => SubagentText | undefined;
  // The running background jobs of the session family on the screen.
  readonly shownJobs: () => ReadonlyArray<Job>;
  // The main session of the family of a session. All sessions of 1 family give the same ID.
  readonly familyOf: (sessionID: string) => string;
  // The main session of the family on the screen. It is undefined while no session is on the screen.
  readonly shownFamily: () => string | undefined;
  readonly stop: () => void;
};

type Known = {
  readonly parentID?: string | undefined;
  readonly name?: string | undefined;
  readonly agentID?: string | undefined;
  // The display name of the agent. Only a job gives it.
  readonly agentName?: string | undefined;
};

type SubagentJob = Extract<Job, { kind: 'subagent' }>;

const fromJob = ({ sessionID, agent, description }: SubagentJob): Known => ({
  parentID: sessionID,
  name: description,
  agentName: agent,
});

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// Keeps the parent, the name, and the agent of each subagent until `stop`. opencode loads a new session some time after its
// first events, and it removes a job at its end.
export function trackSubagents({
  data,
  ui: { router },
}: {
  readonly data: Pick<Host['data'], 'on' | 'job'> & {
    readonly session: Pick<Host['data']['session'], 'get'>;
  };
  readonly ui: { readonly router: Pick<Host['ui']['router'], 'current'> };
}): TrackedSubagents {
  const known = new Map<string, Known>();
  const remember = (sessionID: string, fields: Known): void => {
    known.set(sessionID, { ...known.get(sessionID), ...fields });
  };
  const topOf = (sessionID: string): string => {
    const parentID = known.get(sessionID)?.parentID ?? data.session.get(sessionID)?.parentID;
    return parentID === undefined ? sessionID : topOf(parentID);
  };
  const shownFamily = (): string | undefined => {
    const route = router.current();
    return route.type === 'session' ? topOf(route.sessionID) : undefined;
  };
  const shownJobs = (): ReadonlyArray<Job> => {
    const family = shownFamily();
    return family === undefined ? [] : (data.job?.list?.(family) ?? []);
  };
  // The job list is the only source for a nested subagent that started before the Plugin, while opencode did not load it.
  const listed = (sessionID: string): Known | undefined => {
    const job = shownJobs().find(
      (entry): entry is SubagentJob =>
        entry.kind === 'subagent' && entry.childSessionID === sessionID,
    );
    return job && fromJob(job);
  };
  const stop = releaseAll([
    data.on('session.created', ({ data: { sessionID, parentID, title, agent } }) => {
      if (parentID !== undefined) {
        remember(sessionID, { parentID, name: title, agentID: agent });
      }
    }),
    data.on('experimental.job.updated', ({ data: { info } }) => {
      if (info.kind === 'subagent') {
        remember(info.childSessionID, fromJob(info));
      }
    }),
    data.on('session.agent.selected', ({ data: { sessionID, agent } }) => {
      if (known.has(sessionID)) {
        // The display name is that of the agent before.
        remember(sessionID, { agentID: agent, agentName: undefined });
      }
    }),
  ]);
  return {
    find: (sessionID) => {
      const session = data.session.get(sessionID);
      const own = known.get(sessionID) ?? listed(sessionID);
      if ((own?.parentID ?? session?.parentID) === undefined) {
        return undefined;
      }
      return {
        // The name is the same as in the row of the subagent.
        name: session?.title || own?.name || 'untitled',
        agent: own?.agentName || capitalized(own?.agentID || session?.agent || 'subagent'),
      };
    },
    shownJobs,
    familyOf: (sessionID) => {
      const top = topOf(sessionID);
      const isShown = shownJobs().some(
        (job) => job.sessionID === top || (job.kind === 'subagent' && job.childSessionID === top),
      );
      return (isShown ? shownFamily() : undefined) ?? top;
    },
    shownFamily,
    stop,
  };
}
