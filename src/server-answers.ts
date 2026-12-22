import { createSignal } from 'solid-js';
import type { Host } from './host.ts';
import { releaseAll } from './release-all.ts';
import { StatusRpc } from './rpc.ts';

// The members of the host that a request needs.
export type AnswersHost = {
  readonly client: Pick<Host['client'], 'rpc'>;
  readonly data: Pick<Host['data'], 'on'>;
};

// The answers of 1 RPC method of the server part, by folder.
export type ServerAnswers<Value> = {
  // Asks for the answer in a folder. After a call, it does nothing until the answer of the server can be different. A Solid
  // effect that calls it then runs again.
  readonly load: (directory: string) => void;
  // A Solid reader gets the value when it arrives. A new request keeps the previous value until its answer arrives. The value is
  // undefined before the first answer, after a failed call, and after an answer of an incorrect form.
  readonly value: (directory: string) => Value | undefined;
  readonly stop: () => void;
};

// The events after which an answer can be different. The server part also starts late or again, and `plugin.updated` then
// comes after a failed call.
const CHANGE_EVENTS = ['config.updated', 'plugin.updated'] as const;

type Rpc = ReturnType<Host['client']['rpc']>;
type CallOptions = Parameters<Rpc[keyof Rpc]>[1];

// `ask` calls the RPC method with the options, which name the folder. `read` examines the answer, and gives undefined for an incorrect form.
export function createServerAnswers<Answer, Value>({
  client,
  data,
  ask,
  read,
}: AnswersHost & {
  readonly ask: (rpc: Rpc, options: CallOptions) => Promise<Answer>;
  readonly read: (answer: Answer) => Value | undefined;
}): ServerAnswers<Value> {
  const rpc = client.rpc(StatusRpc);
  const [values, setValues] = createSignal<ReadonlyMap<string, Value | undefined>>(new Map());
  // The number of change events. An event does not tell all folders that it changes, so it applies to each folder.
  const [changes, setChanges] = createSignal(0);
  // The value of `changes` at the last request for each folder.
  const asked = new Map<string, number>();
  const request = async (directory: string, change: number): Promise<void> => {
    const value = await ask(rpc, { location: { directory } }).then(read, () => undefined);
    // The answer of an older request can be from before the change.
    if (asked.get(directory) === change) {
      setValues((all) => new Map(all).set(directory, value));
    }
  };
  return {
    load: (directory) => {
      const change = changes();
      if (asked.get(directory) !== change) {
        asked.set(directory, change);
        void request(directory, change);
      }
    },
    value: (directory) => values().get(directory),
    stop: releaseAll(
      CHANGE_EVENTS.map((type) =>
        data.on(type, () => {
          setChanges((count) => count + 1);
        }),
      ),
    ),
  };
}
