// PROTOTYPE, wipe me. 4 places of the settings gear in the versions footer, below the real Sidebar. See README.md.
import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import pkg from '../../package.json' with { type: 'json' };
import { runGit } from '../../src/header/run-git.ts';
import { start } from '../../src/tui.tsx';

const VARIANTS = ['A last row, right edge', 'B first row, right edge', 'C after the Theme name', 'D first row, with a word'];
const SIGNS = [
  ['text gear', '\u2699\uFE0E'],
  ['Nerd Font cog', '\uf013'],
  ['Nerd Font gear', '\ueb51'],
  ['3 lines', '\u2261'],
] as const;
const TONES = ['muted', 'base', 'faint'] as const;

export default Plugin.define({
  id: 'opencode-status-sidebar',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant, setVariant] = createSignal(Math.max(0, 'ABCD'.indexOf(process.env['PROTO_VARIANT'] ?? 'A')));
    const [sign, setSign] = createSignal(0);
    const [tone, setTone] = createSignal(0);

    const openView = (): void => {
      context.ui.dialog.show(() => (
        <box paddingLeft={2} paddingRight={2} paddingBottom={1} gap={1}>
          <text fg={theme.surface('dialog').text.base}><b>Settings view</b></text>
          <text fg={theme.surface('dialog').text.muted}>PROTOTYPE: only a placeholder. Press esc to close.</text>
        </box>
      ));
    };
    const Gear = (props: { word?: string }): JSX.Element => {
      const [hover, setHover] = createSignal(false);
      return (
        // The release opens the dialog: opencode closes a dialog when the button goes up outside its box.
        <box flexShrink={0} onMouseUp={openView} onMouseOver={() => setHover(true)} onMouseOut={() => setHover(false)}>
          <text wrapMode="none" fg={hover() ? theme.hue.accent[500] : theme.text[TONES[tone()]!]}>
            {SIGNS[sign()]![1] + (props.word ?? '')}
          </text>
        </box>
      );
    };
    const Version = (props: { label: string; value: string }): JSX.Element => (
      <box flexDirection="row" flexShrink={0}>
        <text wrapMode="none" fg={theme.text.muted}>{`${props.label}: `}</text>
        <text wrapMode="none" fg={theme.text.base}>{props.value}</text>
      </box>
    );
    const Footer = (): JSX.Element => (
      <box width="100%">
        <box flexDirection="row" width="100%">
          <Version label="opencode" value={context.app.version} />
          <box flexGrow={1} />
          <Show when={variant() === 1}><Gear /></Show>
          <Show when={variant() === 3}><Gear word=" settings" /></Show>
        </box>
        <box flexDirection="row" width="100%">
          <Version label="status-sidebar" value={`${pkg.version}, inherit`} />
          <Show when={variant() === 2}><box width={1} /><Gear /></Show>
          <box flexGrow={1} />
          <Show when={variant() === 0}><Gear /></Show>
        </box>
      </box>
    );

    const Switcher = (props: { label: string; go: (step: number) => void }): JSX.Element => (
      <box flexDirection="row" gap={1}>
        <For each={[-1, 1]}>
          {(step) => (
            <box onMouseDown={() => props.go(step)} backgroundColor={theme.hue.accent[500]} paddingLeft={1} paddingRight={1}>
              <text fg={theme.background.base}>{step < 0 ? '<' : '>'}</text>
            </box>
          )}
        </For>
        <text wrapMode="none" fg={theme.text.base}>{props.label}</text>
      </box>
    );
    const turn = (value: number, step: number, count: number): number => (value + step + count) % count;
    const footer = (): JSX.Element => (
      <box width="100%" gap={1}>
        <box>
          <text fg={theme.text.faint}>PROTOTYPE switcher</text>
          <Switcher label={VARIANTS[variant()]!} go={(step) => setVariant(turn(variant(), step, VARIANTS.length))} />
          <Switcher label={`sign: ${SIGNS[sign()]![0]}`} go={(step) => setSign(turn(sign(), step, SIGNS.length))} />
          <Switcher label={`color: ${TONES[tone()]}`} go={(step) => setTone(turn(tone(), step, TONES.length))} />
        </box>
        <Footer />
      </box>
    );

    // The real Plugin runs. Only its footer changes.
    const ui = Object.create(context.ui, {
      slot: {
        value: (claim: any) =>
          context.ui.slot(claim.replace === 'sidebar.footer' ? { replace: 'sidebar.footer', render: footer } : claim),
      },
    });
    const host = Object.create(context, { ui: { value: ui } });
    const stop = start(
      host,
      (props) => <PluginContextProvider value={context}>{props.children}</PluginContextProvider>,
      runGit,
    );
    // The Sidebar shows only in a session. An empty session needs no model.
    void context.client.session.create({}).then((session: any) => {
      context.ui.router.navigate({ type: 'session', sessionID: session.id });
    });
    return stop;
  },
});
