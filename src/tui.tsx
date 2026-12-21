import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createEffect, createRoot, createSignal, onCleanup } from 'solid-js';
import pkg from '../package.json' with { type: 'json' };
import type { Host, SlotClaim } from './host.ts';
import type { SidebarMode } from './options.ts';
import { parseOptions } from './options.ts';
import { foldState } from './plugins/sidebar/fold-state.ts';
import { builtinSections } from './plugins/sidebar/registry.ts';
import type { SectionProvider } from './plugins/sidebar/sections.tsx';
import { Sections } from './plugins/sidebar/sections.tsx';
import { VersionsFooter } from './plugins/sidebar/versions.tsx';
import type { SpeedStatsColors } from './plugins/status-line/status-line.tsx';
import { SpeedStats } from './plugins/status-line/status-line.tsx';
import type { StreamedText } from './plugins/status-line/turn.ts';
import { addStreamedText, EMPTY_TURN, turnFromMessages } from './plugins/status-line/turn.ts';
import { TOAST_TITLE } from './toast.ts';

const PLUGIN_ID = 'a1exk-dev.opencode-status-sidebar';

type SidebarPath = 'sidebar.content' | 'sidebar.footer';
type SidebarRender = Extract<SlotClaim, { append: SidebarPath }>['render'];

// A replace claim hides the opencode Sections, the opencode directory row, and the prepend and append claims of
// other Plugins on the same path. An append claim keeps them.
function sidebarClaim(mode: SidebarMode, path: SidebarPath, render: SidebarRender): SlotClaim {
  return mode === 'replace' ? { replace: path, render } : { append: path, render };
}

// Adds the speed stats to the right end of the Status line of one session. opencode draws the other items of the row.
// The Plugin makes no claim on `prompt.footer.status`, so opencode draws its spinner and its key hints.
// The disposal of the owner of the claim releases the claim.
function appendSpeedStats(host: Host, sessionID: string): void {
  const [turn, setTurn] = createSignal(EMPTY_TURN);
  createEffect(() => {
    const messages = host.data.session.message.list(sessionID);
    setTurn((previous) => turnFromMessages(messages, previous));
  });
  const addText = (event: { readonly data: StreamedText }): void => {
    setTurn((previous) => addStreamedText(previous, event.data));
  };
  onCleanup(host.data.on('session.text.delta', addText));
  onCleanup(host.data.on('session.reasoning.delta', addText));
  const colors: SpeedStatsColors = {
    get base() {
      return host.theme.text.base;
    },
    get muted() {
      return host.theme.text.muted;
    },
  };
  onCleanup(
    host.ui.slot({
      append: 'prompt.footer',
      render: (): JSX.Element => <SpeedStats turn={turn()} colors={colors} clock={Date.now} />,
    }),
  );
}

// The setup of a Plugin does not run under a Solid owner, so the route watch has its own root.
function watchSpeedStats(host: Host): () => void {
  const dispose = createRoot((disposeRoot) => {
    createEffect(() => {
      const route = host.ui.router.current();
      if (route.type === 'session') {
        appendSpeedStats(host, route.sessionID);
      }
    });
    return disposeRoot;
  });
  return dispose;
}

// `provider` gives the Plugin Context to each Section.
export function start(host: Host, provider: SectionProvider): () => void {
  const options = parseOptions(host.options);
  for (const message of options.warnings) {
    host.ui.toast.show({ variant: 'warning', title: TOAST_TITLE, message });
  }
  const releases: Array<() => void> = [];
  if (options.sidebar) {
    const fold = foldState(host.storage, host.ui.toast);
    releases.push(
      host.ui.slot(
        sidebarClaim(options.sidebarMode, 'sidebar.content', (): JSX.Element => (
          <Sections
            sections={builtinSections}
            folded={fold.folded}
            onToggle={fold.toggle}
            theme={host.theme}
            provider={provider}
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
  if (options.statusLine) {
    releases.push(watchSpeedStats(host));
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
    start(context, (props): JSX.Element => (
      <PluginContextProvider value={context}>{props.children}</PluginContextProvider>
    )),
});
