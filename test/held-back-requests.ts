import type { SessionMessage } from '../src/host.ts';
import type { fakeHost } from './fake-host.ts';
import { readPage } from './fake-host.ts';

type LoadMessages = NonNullable<NonNullable<Parameters<typeof fakeHost>[0]>['loadMessages']>;
type Answer = Awaited<ReturnType<LoadMessages>>;

// The requests for the messages of a session. A test gives each answer when it wants.
export function heldBackRequests(): {
  readonly loadMessages: LoadMessages;
  readonly inputs: Array<Parameters<LoadMessages>[0]>;
  // Answers a request as the server does. `messages` is the full history of the session, from old to new.
  readonly answer: (index: number, messages: ReadonlyArray<SessionMessage>) => void;
  readonly fail: (index: number) => void;
} {
  const inputs: Array<Parameters<LoadMessages>[0]> = [];
  const requests: Array<PromiseWithResolvers<Answer>> = [];
  return {
    inputs,
    loadMessages: (input) => {
      const request = Promise.withResolvers<Answer>();
      inputs.push(input);
      requests.push(request);
      return request.promise;
    },
    answer: (index, messages) => {
      const input = inputs[index];
      if (input === undefined) {
        throw new Error(`The Plugin did not send the request ${index}.`);
      }
      requests[index]?.resolve(readPage(messages, input));
    },
    fail: (index) => requests[index]?.reject(new Error('The server does not answer.')),
  };
}
