import { createSignal } from 'solid-js';

// The requests for the messages of the subagents. The Plugin sends them one after the other, so that many subagents send no
// burst of requests.
export type SubagentTurn = {
  // Tells if a request for a different subagent runs. It notifies a Solid reader.
  readonly isTaken: (sessionID: string) => boolean;
  readonly take: (sessionID: string) => void;
  // It does nothing when the subagent has no turn.
  readonly release: (sessionID: string) => void;
};

export function createSubagentTurn(): SubagentTurn {
  const [loading, setLoading] = createSignal<ReadonlySet<string>>(new Set());
  return {
    isTaken: (sessionID) => loading().difference(new Set([sessionID])).size > 0,
    take: (sessionID) => {
      setLoading((ids) => new Set(ids).add(sessionID));
    },
    release: (sessionID) => {
      if (loading().has(sessionID)) {
        setLoading((ids) => ids.difference(new Set([sessionID])));
      }
    },
  };
}
