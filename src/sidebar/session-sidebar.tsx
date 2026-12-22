import { homedir } from 'node:os';
import type { JSX } from '@opentui/solid';
import { createMemo } from 'solid-js';
import { animationsOn } from '../animations.ts';
import { createGitState } from '../header/git-state.ts';
import { isWorktree } from '../header/is-worktree.ts';
import { readGitState } from '../header/read-git-state.ts';
import { onRefreshEvent } from '../header/refresh-events.ts';
import type { RunGit } from '../header/run-git.ts';
import { tildify } from '../header/tildify.ts';
import type { Host } from '../host.ts';
import { builtinPlugins } from '../plugins/registry.ts';
import { createSessionData } from '../session-data.ts';
import type { FoldState } from './fold-state.ts';
import type { SidebarPluginProvider } from './sidebar.tsx';
import { Sidebar } from './sidebar.tsx';

// The Sidebar for the current session tab.
export function SessionSidebar(props: {
  readonly host: Pick<Host, 'client' | 'data' | 'keymap' | 'theme' | 'ui'>;
  readonly sessionID: string;
  readonly fold: FoldState;
  readonly provider: SidebarPluginProvider;
  readonly git: RunGit;
}): JSX.Element {
  // `location` of the Plugin Context can be late after a change of the session tab. The session data is correct at once.
  const directory = createMemo(
    () => props.host.data.session.get(props.sessionID)?.location.directory,
  );
  const path = createMemo(() => {
    const folder = directory();
    return folder === undefined ? undefined : tildify(folder, homedir());
  });
  const gitState = createGitState({
    sessionID: () => props.sessionID,
    directory,
    read: async (folder, cancel) =>
      await readGitState(
        folder,
        {
          git: props.git,
          isWorktree: async (at, signal) => await isWorktree(props.host.client, at, signal),
        },
        cancel,
      ),
    onEvent: (refresh) => onRefreshEvent(props.host.data, refresh),
  });
  const plugins = builtinPlugins(
    createSessionData(props.host, { sessionID: () => props.sessionID, directory }),
  );
  return (
    <Sidebar
      path={path()}
      git={gitState()}
      plugins={plugins}
      folded={props.fold.folded}
      onToggle={props.fold.toggle}
      theme={props.host.theme}
      animations={() => animationsOn(props.host.keymap.commands())}
      provider={props.provider}
    />
  );
}
