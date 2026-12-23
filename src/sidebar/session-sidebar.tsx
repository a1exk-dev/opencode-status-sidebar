import { homedir } from 'node:os';
import { isDeepStrictEqual } from 'node:util';
import type { JSX } from '@opentui/solid';
import { createMemo } from 'solid-js';
import { animationsOn } from '../animations.ts';
import type { BackgroundData } from '../background-data.ts';
import { createGitState } from '../header/git-state.ts';
import { isWorktree } from '../header/is-worktree.ts';
import { readGitState } from '../header/read-git-state.ts';
import { onRefreshEvent } from '../header/refresh-events.ts';
import type { RunGit } from '../header/run-git.ts';
import { tildify } from '../header/tildify.ts';
import type { Host, Location } from '../host.ts';
import type { SidebarPlugin } from '../plugins/plugin.ts';
import type { BuiltinInput, RegisteredSidebarPlugin } from '../plugins/registry.ts';
import { createSessionData } from '../session-data.ts';
import type { SettingsReader } from '../settings/settings.ts';
import type { OutputDialogs } from '../shell-output/output-dialogs.tsx';
import { createWorkControls } from '../work-controls.ts';
import type { FoldState } from './fold-state.ts';
import type { SidebarPluginProvider } from './sidebar.tsx';
import { Sidebar } from './sidebar.tsx';

// The Sidebar for the current session tab.
export function SessionSidebar(props: {
  readonly host: Pick<Host, 'client' | 'data' | 'keymap' | 'theme'> & {
    readonly ui: Pick<Host['ui'], 'model' | 'router'>;
  };
  readonly sessionID: string;
  readonly background: BackgroundData;
  readonly dialogs: Pick<OutputDialogs, 'open'>;
  readonly settings: Pick<SettingsReader<RegisteredSidebarPlugin>, 'plugins' | 'own'>;
  readonly fold: FoldState;
  readonly provider: SidebarPluginProvider;
  readonly git: RunGit;
}): JSX.Element {
  // `location` of the Plugin Context can be late after a change of the session tab. The session data is correct at once.
  const location = createMemo<Location | undefined>(
    () => {
      const session = props.host.data.session.get(props.sessionID);
      // opencode changes the fields of the same object when a session moves, so the memo reads each field.
      return (
        session && {
          directory: session.location.directory,
          workspaceID: session.location.workspaceID,
        }
      );
    },
    undefined,
    { equals: isDeepStrictEqual },
  );
  const directory = createMemo(() => location()?.directory);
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
  const input: BuiltinInput = {
    sessionID: () => props.sessionID,
    session: createSessionData(
      { data: props.host.data, ui: props.host.ui, background: props.background },
      { sessionID: () => props.sessionID, location },
    ),
    controls: createWorkControls(
      {
        data: props.host.data,
        ui: props.host.ui,
        background: props.background,
        dialogs: props.dialogs,
      },
      location,
    ),
  };
  const plugins = createMemo(() =>
    props.settings.plugins().map((plugin): SidebarPlugin => ({
      token: plugin,
      id: plugin.id,
      title: plugin.title,
      create: (internal) => plugin.create(input, props.settings.own, internal),
    })),
  );
  return (
    <Sidebar
      path={path()}
      git={gitState()}
      plugins={plugins()}
      folded={(id) => props.fold.folded(props.sessionID, id)}
      onToggle={(id, folded) => {
        props.fold.toggle(props.sessionID, id, folded);
      }}
      theme={props.host.theme}
      animations={() => animationsOn(props.host.keymap.commands())}
      provider={props.provider}
    />
  );
}
