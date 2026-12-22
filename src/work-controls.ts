import type { BackgroundData } from './background-data.ts';
import type { Host, Location, SessionMessage } from './host.ts';
import type { OutputDialogs } from './shell-output/output-dialogs.tsx';
import type { BackgroundShell } from './shells.ts';

// The commands and the memory that only `Agents & shells` needs. The memory stays after a fold and while opencode hides the
// Sidebar.
export type WorkControls = {
  // Asks opencode one time for the session of a subagent. It does nothing when opencode has it.
  readonly loadSubagent: (sessionID: string) => void;
  // Shows a different session on the screen.
  readonly openSession: (sessionID: string) => void;
  // Shows the live output of a background shell in a dialog.
  readonly openOutput: (shell: BackgroundShell) => void;
  // The IDs of the subagents that a revert hid.
  readonly reverted: Set<string>;
  // Keeps the error text of the newest run in the messages of a session.
  readonly rememberFailure: (sessionID: string, messages: ReadonlyArray<SessionMessage>) => void;
};

export const createWorkControls = (
  {
    data,
    ui,
    background,
    dialogs,
  }: {
    readonly data: { readonly session: Pick<Host['data']['session'], 'get'> };
    readonly ui: { readonly router: Pick<Host['ui']['router'], 'navigate'> };
    readonly background: Pick<
      BackgroundData,
      'subagentSessions' | 'revertedSubagents' | 'failureReasons'
    >;
    readonly dialogs: Pick<OutputDialogs, 'open'>;
  },
  // The location of the current session.
  location: () => Location | undefined,
): WorkControls => ({
  loadSubagent: background.subagentSessions.load,
  openSession: (sessionID) => {
    ui.router.navigate({ type: 'session', sessionID });
  },
  openOutput: (shell) => {
    // The shell runs in the folder of its owner. opencode can be without the session of a subagent for a short time.
    const folder = data.session.get(shell.ownerID)?.location ?? location();
    if (folder !== undefined) {
      dialogs.open(shell, folder.directory);
    }
  },
  reverted: background.revertedSubagents,
  rememberFailure: background.failureReasons.remember,
});
