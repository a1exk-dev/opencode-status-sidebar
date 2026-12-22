import { homedir } from 'node:os';
import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createMemo } from 'solid-js';
import pkg from '../package.json' with { type: 'json' };
import { animationsOn } from './animations.ts';
import { createGitState } from './header/git-state.ts';
import { readGitState } from './header/read-git-state.ts';
import { onRefreshEvent } from './header/refresh-events.ts';
import type { RunGit } from './header/run-git.ts';
import { runGit } from './header/run-git.ts';
import { tildify } from './header/tildify.ts';
import type { Host, SlotClaim } from './host.ts';
import type { SidebarMode } from './options.ts';
import { parseOptions } from './options.ts';
import { builtinPlugins } from './plugins/registry.ts';
import type { FoldState } from './sidebar/fold-state.ts';
import { foldState } from './sidebar/fold-state.ts';
import type { SidebarPluginProvider } from './sidebar/sidebar.tsx';
import { Sidebar } from './sidebar/sidebar.tsx';
import { VersionsFooter } from './sidebar/versions.tsx';
import { TOAST_TITLE } from './toast.ts';

const PLUGIN_ID = 'a1exk-dev.opencode-status-sidebar';

type SidebarPath = 'sidebar.content' | 'sidebar.footer';
type SidebarRender = Extract<SlotClaim, { append: SidebarPath }>['render'];

// A replace claim hides the opencode sidebar items, the opencode directory row, and the prepend and append claims of
// other Plugins on the same path. An append claim keeps them.
function sidebarClaim(mode: SidebarMode, path: SidebarPath, render: SidebarRender): SlotClaim {
  return mode === 'replace' ? { replace: path, render } : { append: path, render };
}

// Tells if a folder is in a linked worktree. A subfolder of the main checkout is not a worktree, so this function compares
// the root folders of the project.
async function isWorktree(host: Host, directory: string, signal: AbortSignal): Promise<boolean> {
  const { project } = await host.client.location.get({ location: { directory } }, { signal });
  return project.directory !== project.canonical;
}

// The Sidebar for the current session tab.
function SessionSidebar(props: {
  readonly host: Host;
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
          isWorktree: async (at, signal) => await isWorktree(props.host, at, signal),
        },
        cancel,
      ),
    onEvent: (refresh) => onRefreshEvent(props.host.data, refresh),
  });
  return (
    <Sidebar
      path={path()}
      git={gitState()}
      plugins={builtinPlugins}
      folded={props.fold.folded}
      onToggle={props.fold.toggle}
      theme={props.host.theme}
      animations={() => animationsOn(props.host.keymap.commands())}
      provider={props.provider}
    />
  );
}

// `provider` gives the Plugin Context to each Sidebar plugin. `git` runs the git commands of the Header.
export function start(host: Host, provider: SidebarPluginProvider, git: RunGit): () => void {
  const options = parseOptions(host.options);
  for (const message of options.warnings) {
    host.ui.toast.show({ variant: 'warning', title: TOAST_TITLE, message });
  }
  const releases: Array<() => void> = [];
  if (options.sidebar) {
    const fold = foldState(host.storage, host.ui.toast);
    releases.push(
      host.ui.slot(
        sidebarClaim(options.sidebarMode, 'sidebar.content', (input): JSX.Element => (
          <SessionSidebar
            host={host}
            sessionID={input.sessionID}
            fold={fold}
            provider={provider}
            git={git}
          />
        )),
      ),
    );
    const versions = { opencode: host.app.version, statusSidebar: pkg.version };
    releases.push(
      host.ui.slot(
        sidebarClaim(options.sidebarMode, 'sidebar.footer', (): JSX.Element => (
          <VersionsFooter versions={versions} theme={host.theme} />
        )),
      ),
    );
  }
  return () => {
    for (const release of releases) {
      release();
    }
  };
}

export default Plugin.define({
  id: PLUGIN_ID,
  setup: (context) =>
    start(
      context,
      (props): JSX.Element => (
        <PluginContextProvider value={context}>{props.children}</PluginContextProvider>
      ),
      runGit,
    ),
});
