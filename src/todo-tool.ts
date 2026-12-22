import { createSignal } from 'solid-js';
import type { Host } from './host.ts';
import { releaseAll } from './release-all.ts';
import type { TodowriteAnswer } from './rpc.ts';
import { StatusRpc } from './rpc.ts';

// `unknown` means that the server part did not answer yet, or that the call failed.
export type TodoToolState = 'on' | 'off' | 'unknown';

// The state of the `todowrite` tool of opencode, by folder.
export type TodoTool = {
  // Asks for the state in a folder. After a call, it does nothing until the tool list of opencode can be different. A Solid
  // effect that calls it then runs again.
  readonly load: (directory: string) => void;
  // A Solid reader gets the state when it arrives. A new request keeps the previous state until its answer arrives.
  readonly state: (directory: string) => TodoToolState;
  readonly stop: () => void;
};

// The events after which the tool list can be different. The server part also starts late or again, and `plugin.updated`
// then comes after a failed call.
const CHANGE_EVENTS = ['config.updated', 'plugin.updated'] as const;

function readAnswer(answer: TodowriteAnswer): TodoToolState {
  const on =
    typeof answer === 'object' && answer !== null && 'on' in answer ? answer.on : undefined;
  if (typeof on !== 'boolean') {
    return 'unknown';
  }
  return on ? 'on' : 'off';
}

export function createTodoTool({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'rpc'>;
  readonly data: Pick<Host['data'], 'on'>;
}): TodoTool {
  const rpc = client.rpc(StatusRpc);
  const [states, setStates] = createSignal<ReadonlyMap<string, TodoToolState>>(new Map());
  // The number of change events. An event does not tell all folders that it changes, so it applies to each folder.
  const [changes, setChanges] = createSignal(0);
  // The value of `changes` at the last request for each folder.
  const asked = new Map<string, number>();
  const ask = async (directory: string, change: number): Promise<void> => {
    const state = await rpc
      .todowrite({}, { location: { directory } })
      .then(readAnswer, () => 'unknown' as const);
    // The answer of an older request can be from before the change.
    if (asked.get(directory) === change) {
      setStates((all) => new Map(all).set(directory, state));
    }
  };
  return {
    load: (directory) => {
      const change = changes();
      if (asked.get(directory) !== change) {
        asked.set(directory, change);
        void ask(directory, change);
      }
    },
    state: (directory) => states().get(directory) ?? 'unknown',
    stop: releaseAll(
      CHANGE_EVENTS.map((type) =>
        data.on(type, () => {
          setChanges((count) => count + 1);
        }),
      ),
    ),
  };
}
