import type { Host, Job } from './host.ts';
import { releaseAll } from './release-all.ts';

export type KnownSubagent = {
  readonly parentID?: string | undefined;
  readonly name?: string | undefined;
  readonly agentID?: string | undefined;
  // The display name of the agent. Only a job gives it.
  readonly agentName?: string | undefined;
};

export type SubagentJob = Extract<Job, { kind: 'subagent' }>;

export const fromSubagentJob = ({ sessionID, agent, description }: SubagentJob): KnownSubagent => ({
  parentID: sessionID,
  name: description,
  agentName: agent,
});

export type KnownSubagents = {
  // Gives undefined for a session that no event named as a subagent.
  readonly get: (sessionID: string) => KnownSubagent | undefined;
  readonly stop: () => void;
};

// Keeps the parent, the name, and the agent of each subagent until `stop`. opencode loads a new session some time after its
// first events, and it removes a job at its end.
export function trackSubagents(data: Pick<Host['data'], 'on'>): KnownSubagents {
  const known = new Map<string, KnownSubagent>();
  const remember = (sessionID: string, fields: KnownSubagent): void => {
    known.set(sessionID, { ...known.get(sessionID), ...fields });
  };
  const stop = releaseAll([
    data.on('session.created', ({ data: { sessionID, parentID, title, agent } }) => {
      if (parentID !== undefined) {
        remember(sessionID, { parentID, name: title, agentID: agent });
      }
    }),
    data.on('experimental.job.updated', ({ data: { info } }) => {
      if (info.kind === 'subagent') {
        remember(info.childSessionID, fromSubagentJob(info));
      }
    }),
    data.on('session.agent.selected', ({ data: { sessionID, agent } }) => {
      if (known.has(sessionID)) {
        // The display name is that of the agent before.
        remember(sessionID, { agentID: agent, agentName: undefined });
      }
    }),
  ]);
  return { get: (sessionID) => known.get(sessionID), stop };
}
