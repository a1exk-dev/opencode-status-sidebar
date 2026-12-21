import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createRoot, createSignal, onCleanup } from 'solid-js';
import pkg from '../package.json' with { type: 'json' };
import { showFirstRunToast } from './first-run.ts';
import { parseOptions } from './options.ts';
import { builtinSections } from './plugins/sidebar/registry.ts';
import type { Folded } from './plugins/sidebar/section.ts';
import type { SectionProvider, SectionsTheme } from './plugins/sidebar/sections.tsx';
import { Sections } from './plugins/sidebar/sections.tsx';
import { VersionsFooter } from './plugins/sidebar/versions.tsx';
import { ARMED_MS, DISARMED, press, settle } from './plugins/status-line/interrupt.ts';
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
  readonly keymap: Pick<Context['keymap'], 'shortcuts' | 'layer'>;
  readonly theme: SectionsTheme & {
    readonly text: { readonly feedback: { readonly warning: { readonly base: RGBA } } };
  };
  readonly storage: Pick<Context['storage'], 'store'>;
};

// The state of the session that the Status line shows. The shadow command reads it at each press.
type PressSource = { readonly running: () => boolean; readonly mode: () => string };

type InterruptKey = {
  // True while the count is more than 0.
  readonly armed: () => boolean;
  // Sets the session that the count follows, with a count of 0. `undefined` stops the count.
  readonly follow: (source: PressSource | undefined) => void;
  // Applies the reset rules at this time. A read of `running` in a computation tracks it.
  readonly settle: () => void;
  readonly dispose: () => void;
};

// Counts the presses of the interrupt key with a shadow command. The command has the host id and binds no key,
// so it runs on each press of the host key, also a user key from cli.json. Priority 1 puts it before the host
// command, and `false` lets the host command run next.
// Call it with no Solid owner: the host then makes the layer under its own owner, which has the keymap provider.
function watchInterruptKey(host: Host): InterruptKey {
  const [armed, setArmed] = createSignal(DISARMED);
  let source: PressSource | undefined;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const settleAt = (now: number): void => {
    const running = source?.running() ?? false;
    setArmed((previous) => settle(previous, { running, now }));
  };
  const clearTimers = (): void => {
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers.clear();
  };
  host.keymap.layer(() => ({
    mode: 'global',
    priority: 1,
    commands: [
      {
        id: 'session.interrupt',
        title: 'Interrupt session',
        group: 'Session',
        bind: false,
        run: (): false => {
          const now = Date.now();
          const input = {
            running: source?.running() ?? false,
            mode: source?.mode() ?? 'normal',
            now,
          };
          setArmed((previous) => press(previous, input));
          // As the host does, each press starts its own reset. The reset uses at least the deadline of its press.
          const timer = setTimeout(() => {
            timers.delete(timer);
            settleAt(Math.max(Date.now(), now + ARMED_MS));
          }, ARMED_MS);
          timers.add(timer);
          return false;
        },
      },
    ],
  }));
  return {
    armed: () => armed().count > 0,
    follow: (next) => {
      source = next;
      clearTimers();
      setArmed(DISARMED);
    },
    settle: () => settleAt(Date.now()),
    dispose: clearTimers,
  };
}

// Claims the Status line for one session, until the owner of the claim is disposed.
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
  let footer: { readonly mode: string } | undefined;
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
  const interrupt = watchInterruptKey(host);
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

function withoutProvider(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

// `provider` gives the Plugin Context to each Section. The entry test has no Plugin Context, so it gives no provider.
export function start(host: Host, provider: SectionProvider = withoutProvider): () => void {
  const options = parseOptions(host.options);
  for (const message of options.warnings) {
    host.ui.toast.show({ variant: 'warning', title: 'opencode-tui', message });
  }
  showFirstRunToast(host.storage, host.ui.toast);
  const releases: Array<() => void> = [];
  if (options.sidebar) {
    // The fold state of each Section id. The store is Plugin-level, so it stays after a restart and in each project.
    const [folded, setFolded] = host.storage.store<Record<string, boolean>>('folded', {
      initial: {},
    });
    const onToggle = (id: string, next: boolean): void => {
      setFolded((draft) => {
        draft[id] = next;
      }).catch(() => {
        host.ui.toast.show({
          variant: 'error',
          title: 'opencode-tui',
          message: 'The fold state was not saved.',
        });
      });
    };
    releases.push(
      host.ui.slot({
        append: 'sidebar.content',
        render: (): JSX.Element => (
          <Sections
            sections={builtinSections}
            folded={(): Folded => folded}
            onToggle={onToggle}
            theme={host.theme}
            provider={provider}
          />
        ),
      }),
    );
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

export default Plugin.define({
  id: PLUGIN_ID,
  setup: (context) =>
    start(context, (props): JSX.Element => (
      <PluginContextProvider value={context}>{props.children}</PluginContextProvider>
    )),
});
