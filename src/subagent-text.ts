import type { Host } from './host.ts';
import type { KnownSubagent, KnownSubagents, SubagentJob } from './known-subagents.ts';
import { fromSubagentJob } from './known-subagents.ts';
import type { SessionFamily } from './session-family.ts';
import { subagentName } from './subagent-facts.ts';

// The name of a subagent and the display name of its agent, for example `General`.
export type SubagentText = { readonly name: string; readonly agent: string };

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// Gives a function that finds the texts for a toast. The function gives undefined for a main session.
export function createSubagentText(
  session: Pick<Host['data']['session'], 'get'>,
  known: Pick<KnownSubagents, 'get'>,
  { shownJobs }: Pick<SessionFamily, 'shownJobs'>,
): (sessionID: string) => SubagentText | undefined {
  // The job list is the only source for a nested subagent that started before the Plugin, while opencode did not load it.
  const listed = (sessionID: string): KnownSubagent | undefined => {
    const job = shownJobs().find(
      (entry): entry is SubagentJob =>
        entry.kind === 'subagent' && entry.childSessionID === sessionID,
    );
    return job && fromSubagentJob(job);
  };
  return (sessionID) => {
    const loaded = session.get(sessionID);
    const own = known.get(sessionID) ?? listed(sessionID);
    if ((own?.parentID ?? loaded?.parentID) === undefined) {
      return undefined;
    }
    return {
      name: subagentName(loaded?.title, own?.name),
      agent: own?.agentName || capitalized(own?.agentID || loaded?.agent || 'subagent'),
    };
  };
}
