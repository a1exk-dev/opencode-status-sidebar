import { createSignal, onCleanup } from 'solid-js';
import type { Host, ShellInput, ShellState } from '../host.ts';
import { afterCutSequence, SEQUENCE_LENGTH } from './escape-sequence.ts';

const READ_MS = 1000;
const KEPT_BYTES = 64 * 1024;
// The first read also gets the text before the kept text. This text tells if the limit cuts an escape sequence.
const READ_BYTES = KEPT_BYTES + SEQUENCE_LENGTH;

// `failed` is a request that the Plugin repeats. `missing` is a shell that the server does not have.
type Problem = 'failed' | 'missing';

// The output that the Plugin keeps, as the shell wrote it.
export type KeptOutput = {
  readonly text: string;
  // The part of `text` that was already in the previous value. The rest of `text` is new.
  readonly known: string;
};

// The live state and the live output of a shell. Each member is a Solid accessor.
export type ShellOutput = {
  readonly state: () => ShellState;
  // It is undefined before the first answer.
  readonly output: () => KeptOutput | undefined;
  // Tells if the shell wrote more output before `output`.
  readonly omitted: () => boolean;
  // The problem of the last request.
  readonly problem: () => Problem | undefined;
};

// The client gives the error of the server as an object. A folder that the server does not have gives a different error with the
// same HTTP status.
const isShellNotFound = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  '_tag' in error &&
  error._tag === 'ShellNotFoundError';

// Gives the end of the text with a maximum of `KEPT_BYTES`. It starts with a full character, and not inside an escape sequence.
function endOf(text: string): string {
  const bytes = Buffer.from(text);
  let start = Math.max(0, bytes.length - KEPT_BYTES);
  // A UTF-8 character continues with the bytes 0x80 to 0xBF.
  while (start > 0 && ((bytes[start] ?? 0) & 0xc0) === 0x80) {
    start += 1;
  }
  if (start === 0) {
    return text;
  }
  const end = bytes.toString('utf8', start);
  return text.slice(afterCutSequence(text, text.length - end.length));
}

// Reads the shell immediately and then each second, until the Solid owner ends. The next read starts only after the answer of the
// previous read. The reads continue after the end of the shell, so that the last lines arrive.
export function createShellOutput(client: Host['client']['shell'], input: ShellInput): ShellOutput {
  const [state, setState] = createSignal<ShellState>({ status: 'running' });
  const [output, setOutput] = createSignal<KeptOutput>();
  const [omitted, setOmitted] = createSignal(false);
  const [problem, setProblem] = createSignal<Problem>();
  let stopped = false;
  let running = true;
  let cursor: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const append = (page: string): void => {
    // An equal output draws nothing again.
    if (page === '' && output() !== undefined) {
      return;
    }
    const all = (output()?.text ?? '') + page;
    const text = endOf(all);
    if (text.length < all.length) {
      setOmitted(true);
    }
    setOutput({ text, known: text.slice(0, Math.max(0, text.length - page.length)) });
  };

  // Tells if the server already has more output. Each request can end after the close of the dialog.
  const read = async (): Promise<boolean> => {
    if (running) {
      const { data } = await client.get(input);
      if (stopped) {
        return false;
      }
      running = data.status === 'running';
      setState(data);
    }
    if (cursor === undefined) {
      const { data } = await client.output({ ...input, cursor: Number.MAX_SAFE_INTEGER });
      if (stopped) {
        return false;
      }
      cursor = Math.max(0, data.size - READ_BYTES);
      setOmitted(data.size > KEPT_BYTES);
    }
    const from = cursor;
    const { data } = await client.output({ ...input, cursor: from, limit: READ_BYTES });
    if (stopped) {
      return false;
    }
    cursor = data.cursor;
    append(data.output);
    setProblem(undefined);
    // The cursor does not move while the last character is not complete.
    return data.cursor > from && data.cursor < data.size;
  };

  const readAgain = async (): Promise<void> => {
    let more = false;
    try {
      more = await read();
    } catch (error) {
      if (stopped) {
        return;
      }
      const missing = isShellNotFound(error);
      setProblem(missing ? 'missing' : 'failed');
      if (missing) {
        return;
      }
    }
    if (!stopped) {
      timer = setTimeout(() => void readAgain(), more ? 0 : READ_MS);
    }
  };

  void readAgain();
  onCleanup(() => {
    stopped = true;
    clearTimeout(timer);
  });
  return { state, output, omitted, problem };
}
