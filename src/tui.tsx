import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createEffect, createRoot, createSignal, onCleanup } from 'solid-js';
import pkg from '../package.json' with { type: 'json' };
import type { Host } from './host.ts';
import type { SidebarMode } from './options.ts';
import { parseOptions } from './options.ts';
import { foldState } from './plugins/sidebar/fold-state.ts';
import { builtinSections } from './plugins/sidebar/registry.ts';
import type { SectionProvider } from './plugins/sidebar/sections.tsx';
import { Sections } from './plugins/sidebar/sections.tsx';
import type { FooterColors } from './plugins/sidebar/versions.tsx';
import { VersionsFooter } from './plugins/sidebar/versions.tsx';
import type { InterruptKey } from './plugins/status-line/interrupt-key.ts';
import { watchInterruptKey } from './plugins/status-line/interrupt-key.ts';
import type { PromptMode } from './plugins/status-line/interrupt.ts';
import { formatKey } from './plugins/status-line/layout.ts';
import type { StatusColors } from './plugins/status-line/status-line.tsx';
import { StatusLine } from './plugins/status-line/status-line.tsx';
import type { StreamedText } from './plugins/status-line/turn.ts';
import { addStreamedText, EMPTY_TURN, turnFromMessages } from './plugins/status-line/turn.ts';
import { TOAST_TITLE } from './toast.ts';

const PLUGIN_ID = 'a1exk-dev.opencode-tui';

// The only Theme. It takes each color from the current opencode theme, so the Plugin has no own colors.
const THEME_NAME = 'inherit';

type Claim = Parameters<Host['ui']['slot']>[0];
type SidebarPath = 'sidebar.content' | 'sidebar.footer';
type SidebarRender = Extract<Claim, { append: SidebarPath }>['render'];

// A replace claim hides the opencode Sections, the opencode directory row, and the prepend and append claims of
// other Plugins on the same path. An append claim keeps them.
function sidebarClaim(mode: SidebarMode, path: SidebarPath, render: SidebarRender): Claim {
  return mode === 'replace' ? { replace: path, render } : { append: path, render };
}

// Claims the Status line for one session. The disposal of the owner of the claim releases the claim.
function claimStatusLine(host: Host, sessionID: string, interrupt: InterruptKey): void {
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
  // The slot input of the claim. The shadow command reads its mode at each press.
  let footer: { readonly mode: PromptMode } | undefined;
  interrupt.follow({ running: () => turn().running, mode: () => footer?.mode ?? 'normal' });
  onCleanup(() => interrupt.follow(undefined));
  createEffect(interrupt.settle);
  const colors: StatusColors = {
    get base() {
      return host.theme.text.base;
    },
    get muted() {
      return host.theme.text.muted;
    },
    get accent() {
      return host.theme.hue.accent[500];
    },
    get warning() {
      return host.theme.text.feedback.warning.base;
    },
  };
  const key = (id: string): string => formatKey(host.keymap.shortcuts(id)[0] ?? '');
  onCleanup(
    host.ui.slot({
      replace: 'prompt.footer',
      render: (input): JSX.Element => {
        footer = input;
        return (
          <StatusLine
            turn={turn()}
            keys={{ interrupt: key('session.interrupt'), commands: key('command.palette.show') }}
            colors={colors}
            armed={interrupt.armed()}
            clock={Date.now}
          />
        );
      },
    }),
  );
}

// The setup of a Plugin does not run under a Solid owner, so the route watch has its own root.
function watchStatusLine(host: Host): () => void {
  const interrupt = watchInterruptKey(host.keymap);
  const dispose = createRoot((disposeRoot) => {
    createEffect(() => {
      const route = host.ui.router.current();
      if (route.type === 'session') {
        claimStatusLine(host, route.sessionID, interrupt);
      }
    });
    return disposeRoot;
  });
  return () => {
    dispose();
    interrupt.dispose();
  };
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
    const versions = { opencode: host.app.version, opencodeTui: pkg.version };
    const footerColors: FooterColors = {
      get base() {
        return host.theme.text.base;
      },
      get muted() {
        return host.theme.text.muted;
      },
      get faint() {
        return host.theme.text.faint;
      },
    };
    releases.push(
      host.ui.slot(
        sidebarClaim(options.sidebarMode, 'sidebar.footer', (): JSX.Element => (
          <VersionsFooter versions={versions} themeName={THEME_NAME} colors={footerColors} />
        )),
      ),
    );
  }
  if (options.statusLine) {
    releases.push(watchStatusLine(host));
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
