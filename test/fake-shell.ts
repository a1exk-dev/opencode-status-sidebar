import type { Host, ShellPage, ShellState } from '../src/host.ts';
import { shellNotFound } from './fake-host.ts';

type Shells = Host['client']['shell'];
type Request = Parameters<Shells['output']>[0] | Parameters<Shells['get']>[0];

// Tells if the byte is not the first byte of a UTF-8 character.
const isContinuation = (byte: number | undefined): boolean =>
  byte !== undefined && byte >= 0x80 && byte < 0xc0;

// Gives a page of the output as the server does. A page starts and ends on a full character.
function pageOf(
  output: Buffer,
  { cursor, limit = 65_536 }: Parameters<Shells['output']>[0],
): ShellPage {
  const size = output.length;
  if (cursor >= size) {
    return { output: '', cursor: size, size };
  }
  let start = cursor;
  while (isContinuation(output[start])) {
    start += 1;
  }
  let end = Math.min(size, start + limit);
  while (end < size && isContinuation(output[end])) {
    end -= 1;
  }
  return { output: output.subarray(start, end).toString(), cursor: end, size };
}

// The server of 1 shell. The test writes the output, ends the shell, and selects how the server answers.
export function fakeShell(first = ''): {
  readonly shells: Shells;
  // Each request of the Plugin.
  readonly requests: ReadonlyArray<Request>;
  // The largest number of requests that waited for an answer at the same time.
  readonly mostAtOnce: () => number;
  readonly write: (text: string) => void;
  readonly end: (state: ShellState) => void;
  // `hold` keeps the requests until the next change. `fail` is a server that does not answer. `lose` is a server that does not
  // have the shell. `misplace` is a server that does not have the folder.
  readonly answer: (how: 'normally' | 'hold' | 'fail' | 'lose' | 'misplace') => void;
} {
  let output = Buffer.from(first);
  let state: ShellState = { status: 'running' };
  let mode: Parameters<ReturnType<typeof fakeShell>['answer']>[0] = 'normally';
  let held = Promise.withResolvers<void>();
  let open = 0;
  let most = 0;
  const requests: Array<Request> = [];
  const reply = async <Data>(
    input: Request,
    read: () => Data,
  ): Promise<{ readonly data: Data }> => {
    requests.push(input);
    open += 1;
    most = Math.max(most, open);
    try {
      while (mode === 'hold') {
        await held.promise;
      }
      // An answer arrives after the call.
      await Promise.resolve();
      switch (mode) {
        case 'fail':
          throw new Error('Transport');
        case 'lose':
          return await shellNotFound(input);
        case 'misplace':
          // oxlint-disable-next-line typescript/only-throw-error
          throw { _tag: 'LocationNotFoundError', location: input.location, message: 'Not found' };
        default:
          return { data: read() };
      }
    } finally {
      open -= 1;
    }
  };
  return {
    shells: {
      get: (input) => reply(input, () => state),
      output: (input) => reply(input, () => pageOf(output, input)),
    },
    requests,
    mostAtOnce: () => most,
    write: (text) => {
      output = Buffer.concat([output, Buffer.from(text)]);
    },
    end: (next) => {
      state = next;
    },
    answer: (how) => {
      mode = how;
      held.resolve();
      held = Promise.withResolvers();
    },
  };
}
