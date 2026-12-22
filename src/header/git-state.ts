import { createEffect, createSignal, on, onCleanup } from 'solid-js';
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
};

type Result = { readonly directory: string; readonly state: GitState | undefined };

// The git state of the session folder. It is undefined until the first result for that folder arrives. A refresh runs at
// the start and after each change of the session tab or of its folder.
export function createGitState(input: GitStateInput): () => GitState | undefined {
  const [result, setResult] = createSignal<Result>();
  const refresh = async (directory: string, cancel: AbortSignal): Promise<void> => {
    const state = await input.read(directory, cancel);
    if (!cancel.aborted) {
      setResult({ directory, state });
    }
  };
  createEffect(
    on([input.sessionID, input.directory], ([, directory]) => {
      if (directory === undefined) {
        return;
      }
      const cancel = new AbortController();
      onCleanup(() => cancel.abort());
      void refresh(directory, cancel.signal);
    }),
  );
  // A result for the previous folder does not show, also before the effect runs.
  return () => {
    const last = result();
    return last !== undefined && last.directory === input.directory() ? last.state : undefined;
  };
}
