import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import pkg from '../package.json' with { type: 'json' };
import { collectBackgroundData } from './background-data.ts';
import type { RunGit } from './header/run-git.ts';
import { runGit } from './header/run-git.ts';
import type { Host, SlotClaim } from './host.ts';
import { trackSubagents } from './known-subagents.ts';
import type { SidebarMode } from './options.ts';
import { parseOptions } from './options.ts';
import { builtinPlugins } from './plugins/registry.ts';
import { releaseAll } from './release-all.ts';
import { PLUGIN_ID } from './rpc.ts';
import { createSessionFamily } from './session-family.ts';
import { createOutputDialogs } from './shell-output/output-dialogs.tsx';
import { foldState } from './sidebar/fold-state.ts';
import { SessionSidebar } from './sidebar/session-sidebar.tsx';
import type { SidebarPluginProvider } from './sidebar/sidebar.tsx';
import { VersionsFooter } from './sidebar/versions.tsx';
import { createSubagentText } from './subagent-text.ts';
import { TOAST_TITLE } from './toast.ts';
import { watchWork } from './work-events.ts';
import { createWorkToasts } from './work-toasts.ts';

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
    // It continues while the Sidebar is hidden, so it is not a part of the Sidebar.
    const background = collectBackgroundData(host);
    const dialogs = createOutputDialogs(host);
    const subagents = trackSubagents(host.data);
    const family = createSessionFamily(host, subagents);
    const textOf = createSubagentText(host.data.session, subagents, family);
    const toasts = createWorkToasts(host, family);
    releases.push(
      background.stop,
      dialogs.close,
      subagents.stop,
      watchWork(host.data, { family, textOf }, toasts.add),
      toasts.stop,
      host.ui.slot(
        sidebarClaim(options.sidebarMode, 'sidebar.content', (input): JSX.Element => (
          <SessionSidebar
            host={host}
            sessionID={input.sessionID}
            background={background}
            dialogs={dialogs}
            plugins={() => builtinPlugins}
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
  return releaseAll(releases);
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
