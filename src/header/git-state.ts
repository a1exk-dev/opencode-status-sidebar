import { isDeepStrictEqual } from 'node:util';
import { createEffect, createSignal, on, onCleanup, untrack } from 'solid-js';
import type { GitStatus } from './parse-git.ts';

// What the Header shows of a repo.
export type GitState = GitStatus & {
  // True when the folder is in a linked worktree.
  readonly worktree: boolean;
};

type GitStateInput = {
  readonly sessionID: () => string;
  // The session folder. It is undefined when opencode does not have the session.
  readonly directory: () => string | undefined;
  readonly read: (directory: string, cancel: AbortSignal) => Promise<GitState | undefined>;
  // Calls `refresh` after each event that can change the git state. Gives the function that stops the calls.
  readonly onEvent: (refresh: () => void) => () => void;
};

type Result = { readonly directory: string; readonly state: GitState | undefined };

const REFRESH_MS = 5000;

// The git state of the session folder. It is undefined until the first result for that folder arrives. A refresh runs at
// the start, every 5 seconds, after each event, and after each change of the session tab or of its folder. All of this
// stops when the Solid owner ends.
export function createGitState(input: GitStateInput): () => GitState | undefined {
  const [result, setResult] = createSignal<Result | undefined>(undefined, {
    // An equal result causes no redraw.
    equals: isDeepStrictEqual,
  });
  // The refresh that runs now.
  let running: AbortController | undefined;
  // True when a request came while a refresh ran. 1 more refresh then runs after it.
  let again = false;
  const refresh = async (): Promise<void> => {
    const directory = untrack(input.directory);
    if (directory === undefined) {
      return;
    }
    if (running !== undefined) {
      again = true;
      return;
    }
    const cancel = new AbortController();
    running = cancel;
    const state = await input.read(directory, cancel.signal);
    running = undefined;
    if (!cancel.signal.aborted) {
      setResult({ directory, state });
    }
    if (again) {
      again = false;
      await refresh();
    }
  };
  createEffect(
    on([input.sessionID, input.directory], () => {
      // The refresh for the previous session tab ends at once, and the refresh for the new one runs after it.
      running?.abort();
      void refresh();
    }),
  );
  onCleanup(() => {
    again = false;
    running?.abort();
  });
  const timer = setInterval(() => void refresh(), REFRESH_MS);
  onCleanup(() => clearInterval(timer));
  onCleanup(input.onEvent(() => void refresh()));
  // A result for the previous folder does not show, also before the effect runs.
  return () => {
    const last = result();
    return last !== undefined && last.directory === input.directory() ? last.state : undefined;
  };
}
