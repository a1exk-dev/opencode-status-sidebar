import type { SessionMessage } from '../src/host.ts';
import type { LoadMessages } from './fake-host.ts';
import { readPage } from './fake-host.ts';

// The requests of the Plugin of one type. A test gives each answer when it wants. `answer` and `fail` throw for a request
// that the Plugin did not send, so a test cannot pass without the request. `failure` is the error of a failed request.
export function heldBack<Input, Answer>(
  failure: string,
): {
  readonly send: (input: Input) => Promise<Answer>;
  readonly inputs: Array<Input>;
  readonly answer: (index: number, toAnswer: (input: Input) => Answer) => void;
  readonly fail: (index: number) => void;
} {
  const inputs: Array<Input> = [];
  const requests: Array<{ readonly input: Input } & PromiseWithResolvers<Answer>> = [];
  const sent = (index: number): (typeof requests)[number] => {
    const request = requests[index];
    if (request === undefined) {
      throw new Error(`The Plugin did not send the request ${index}.`);
    }
    return request;
  };
  return {
    inputs,
    send: (input) => {
      const request = { input, ...Promise.withResolvers<Answer>() };
      inputs.push(input);
      requests.push(request);
      return request.promise;
    },
    answer: (index, toAnswer) => {
      const { input, resolve } = sent(index);
      resolve(toAnswer(input));
    },
    fail: (index) => {
      sent(index).reject(new Error(failure));
    },
  };
}

// The requests for the messages of a session.
export function heldBackRequests(): {
  readonly loadMessages: LoadMessages;
  readonly inputs: Array<Parameters<LoadMessages>[0]>;
  // Answers a request as the server does. `messages` is the full history of the session, from old to new.
  readonly answer: (index: number, messages: ReadonlyArray<SessionMessage>) => void;
  readonly fail: (index: number) => void;
} {
  const { send, inputs, answer, fail } = heldBack<
    Parameters<LoadMessages>[0],
    Awaited<ReturnType<LoadMessages>>
  >('The server does not answer.');
  return {
    loadMessages: send,
    inputs,
    answer: (index, messages) => {
      answer(index, (input) => readPage(messages, input));
    },
    fail,
  };
}
