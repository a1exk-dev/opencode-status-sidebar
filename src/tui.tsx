import { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createRoot, createSignal, onCleanup } from 'solid-js';
import pkg from '../package.json' with { type: 'json' };
import { parseOptions } from './options.ts';
import { VersionsFooter } from './plugins/sidebar/versions.tsx';
import { formatKey } from './plugins/status-line/layout.ts';
import type { StatusColors } from './plugins/status-line/status-line.tsx';
import { StatusLine } from './plugins/status-line/status-line.tsx';
import type { StreamedText } from './plugins/status-line/turn.ts';
import { addStreamedText, EMPTY_TURN, turnFromMessages } from './plugins/status-line/turn.ts';

export const PLUGIN_ID = '@a1exk-dev/opencode-tui';

type Context = Plugin.Context;

// The members of the Plugin Context that the Plugin uses. Only this module reads the Context.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'> & {
    readonly router: Pick<Context['ui']['router'], 'current'>;
  };
  readonly data: Pick<Context['data'], 'on'> & {
    readonly session: { readonly message: Pick<Context['data']['session']['message'], 'list'> };
  };
  readonly keymap: Pick<Context['keymap'], 'shortcuts'>;
  // The theme colors that the Plugin reads. The type of Context['theme'] comes from a package that is not installed.
  readonly theme: {
    readonly text: { readonly base: RGBA; readonly muted: RGBA };
    readonly hue: { readonly accent: { readonly 500: RGBA } };
  };
};

// Claims the Status line for one session, until the owner of the claim is disposed.
function claimStatusLine(host: Host, sessionID: string): void {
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
  };
  const key = (id: string): string => formatKey(host.keymap.shortcuts(id)[0] ?? '');
  onCleanup(
    host.ui.slot({
      replace: 'prompt.footer',
      render: (): JSX.Element => (
        <StatusLine
          turn={turn()}
          keys={{ interrupt: key('session.interrupt'), commands: key('command.palette.show') }}
          colors={colors}
          clock={Date.now}
        />
      ),
    }),
  );
}

// The setup of a Plugin does not run under a Solid owner, so the route watch has its own root.
function watchStatusLine(host: Host): () => void {
  return createRoot((dispose) => {
    createEffect(() => {
      const route = host.ui.router.current();
      if (route.type === 'session') {
        claimStatusLine(host, route.sessionID);
      }
    });
    return dispose;
  });
}

export function start(host: Host): () => void {
  const options = parseOptions(host.options);
  for (const message of options.warnings) {
    host.ui.toast.show({ variant: 'warning', title: 'opencode-tui', message });
  }
  const releases: Array<() => void> = [];
  if (options.sidebar) {
    const versions = { opencode: host.app.version, opencodeTui: pkg.version };
    releases.push(
      host.ui.slot({
        append: 'sidebar.footer',
        render: (): JSX.Element => <VersionsFooter versions={versions} />,
      }),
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

export default Plugin.define({ id: PLUGIN_ID, setup: (context) => start(context) });
