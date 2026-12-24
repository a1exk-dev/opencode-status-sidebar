import { createSignal } from 'solid-js';
import type { EventType, Host } from './host.ts';
import { releaseAll } from './release-all.ts';

// The answers of opencode to 1 request, by folder.
export type FolderAnswers<Value> = {
  // Asks for the answer in a folder. After a call, it does nothing until the answer can be different. A Solid effect that calls
  // it then runs again.
  readonly load: (directory: string) => void;
  // A Solid reader gets the value when it arrives. A new request keeps the previous value until its answer arrives. The value is
  // undefined before the first answer, after a failed call, and after an answer of an incorrect form.
  readonly value: (directory: string) => Value | undefined;
  // Tells that each answer can be different now, as a change event does.
  readonly expire: () => void;
  readonly stop: () => void;
};

// `ask` sends the request for a folder. `read` examines the answer, and gives undefined for an incorrect form. The Plugin keeps
// only the result of `read`. `changeEvents` are the events after which an answer can be different.
export function createFolderAnswers<Answer, Value>({
  data,
  changeEvents,
  ask,
  read,
}: {
  readonly data: Pick<Host['data'], 'on'>;
  readonly changeEvents: ReadonlyArray<EventType>;
  readonly ask: (directory: string) => Promise<Answer>;
  readonly read: (answer: Answer) => Value | undefined;
}): FolderAnswers<Value> {
  const [values, setValues] = createSignal<ReadonlyMap<string, Value | undefined>>(new Map());
  // The number of changes. An event does not tell all folders that it changes, so it applies to each folder.
  const [changes, setChanges] = createSignal(0);
  const expire = (): void => {
    setChanges((count) => count + 1);
  };
  // The value of `changes` at the last request for each folder.
  const asked = new Map<string, number>();
  const request = async (directory: string, change: number): Promise<void> => {
    const value = await ask(directory).then(read, () => undefined);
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
    expire,
    stop: releaseAll(changeEvents.map((type) => data.on(type, expire))),
  };
}
