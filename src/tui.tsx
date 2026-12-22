import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import pkg from '../package.json' with { type: 'json' };
import type { RunGit } from './header/run-git.ts';
import { runGit } from './header/run-git.ts';
import type { Host, SlotClaim } from './host.ts';
import { createLoadedMessages } from './loaded-messages.ts';
import type { SidebarMode } from './options.ts';
import { parseOptions } from './options.ts';
import { foldState } from './sidebar/fold-state.ts';
import { SessionSidebar } from './sidebar/session-sidebar.tsx';
import type { SidebarPluginProvider } from './sidebar/sidebar.tsx';
import { VersionsFooter } from './sidebar/versions.tsx';
import { countStreamedText } from './streamed-text.ts';
import { TOAST_TITLE } from './toast.ts';

const PLUGIN_ID = 'a1exk-dev.opencode-status-sidebar';

type SidebarPath = 'sidebar.content' | 'sidebar.footer';
type SidebarRender = Extract<SlotClaim, { append: SidebarPath }>['render'];

// A replace claim hides the opencode sidebar items, the opencode directory row, and the prepend and append claims of
// other Plugins on the same path. An append claim keeps them.
function sidebarClaim(mode: SidebarMode, path: SidebarPath, render: SidebarRender): SlotClaim {
  return mode === 'replace' ? { replace: path, render } : { append: path, render };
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
    // These 2 continue while the Sidebar is hidden, so they are not a part of the Sidebar.
    const streamed = countStreamedText(host.data);
    const loaded = createLoadedMessages(host);
    releases.push(
      streamed.stop,
      loaded.stop,
      host.ui.slot(
        sidebarClaim(options.sidebarMode, 'sidebar.content', (input): JSX.Element => (
          <SessionSidebar
            host={host}
            sessionID={input.sessionID}
            streamed={streamed}
            loaded={loaded}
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
