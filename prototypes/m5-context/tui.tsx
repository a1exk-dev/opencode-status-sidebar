// PROTOTYPE, wipe me. 11 variants of the context Sidebar plugin. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { STATES } from './data.ts';
import { click, color, type Part, Row, WIDTH } from './kit.tsx';
import { A } from './variant-a.tsx';
import { B, T1, T2, T3, T4 } from './variant-b.tsx';
import { B1, B2, B3 } from './variant-b-fill.tsx';
import { C } from './variant-c.tsx';
import { D } from './variant-d.tsx';

const VARIANTS = [A, B, C, D, B1, B2, B3, T1, T2, T3, T4];
const KEYS = ['A', 'B', 'C', 'D', 'B1', 'B2', 'B3', 'T1', 'T2', 'T3', 'T4'];
const OTHERS = [['Speed', '48 tok/s'], ['Todo', '3/12'], ['MCP', '2/5']] as const;

export default Plugin.define({
  id: 'prototype.context',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant, setVariant] = createSignal(Math.max(0, KEYS.indexOf(process.env['PROTO_VARIANT'] ?? 'T1')));
    const [state, setState] = createSignal(0);
    const [folded, setFolded] = createSignal(false);
    const usage = () => STATES[state()]!.usage;
    const Button = (props: { label: string; run: () => void }): JSX.Element => (
      <box onMouseDown={click(props.run)} backgroundColor={color(theme, 'accent')} paddingLeft={1} paddingRight={1}>
        <text wrapMode="none" fg={theme.background.base}>{props.label}</text>
      </box>
    );
    const Switcher = (props: { label: string; go: (step: number) => void }): JSX.Element => (
      <box flexDirection="row" gap={1}>
        <Button label="<" run={() => props.go(-1)} />
        <Button label=">" run={() => props.go(1)} />
        <text wrapMode="none" fg={color(theme, 'base')}><b>{props.label}</b></text>
      </box>
    );
    const title = (mark: string, text: string): ReadonlyArray<Part> => [
      { text: `${mark} `, tone: 'muted' },
      { text: `${text}:`, tone: 'base', bold: true },
    ];
    const Rule = (props: { mark: string }): JSX.Element => <text fg={color(theme, 'faint')}>{props.mark.repeat(WIDTH)}</text>;
    const releases = [
      context.ui.slot({
        replace: 'sidebar.content',
        render: () => (
          <box width="100%">
            <Row theme={theme} left={[{ text: '~/Projects/opencode-status-sidebar', tone: 'base', bold: true }]} />
            <text> </text>
            <Row theme={theme} left={[{ text: '\ue725 ', tone: 'muted' }, { text: 'develop', tone: 'base' }]} />
            <text> </text>
            <Rule mark="═" />
            <text> </text>
            <box width="100%" onMouseDown={click(() => setFolded(!folded()))}>
              <Row theme={theme} left={title(folded() ? '▶\uFE0E' : '▼', 'Context')}
                right={folded() ? VARIANTS[variant()]!.folded(usage()) : VARIANTS[variant()]!.expanded(usage())} />
            </box>
            <Show when={!folded()}>
              <text> </text>
              <box paddingLeft={2} width="100%">
                <Show when={VARIANTS[variant()]} keyed>{(item) => <item.body theme={theme} usage={usage()} />}</Show>
              </box>
              <text> </text>
            </Show>
            <For each={OTHERS}>
              {([name, right]) => (
                <>
                  <Rule mark="─" />
                  <Row theme={theme} left={title('▶\uFE0E', name)} right={[{ text: right, tone: 'muted' }]} />
                </>
              )}
            </For>
          </box>
        ),
      }),
      context.ui.slot({
        replace: 'sidebar.footer',
        render: () => (
          <box gap={1}>
            <Switcher label={`${KEYS[variant()]} (${VARIANTS[variant()]!.name})`} go={(step) => setVariant((variant() + step + KEYS.length) % KEYS.length)} />
            <Switcher label={`state: ${STATES[state()]!.name}`} go={(step) => setState((state() + step + STATES.length) % STATES.length)} />
          </box>
        ),
      }),
    ];
    // The sidebar shows only in a session. An empty session needs no model.
    void context.client.session.create({}).then((session: any) => {
      context.ui.router.navigate({ type: 'session', sessionID: session.id });
    });
    return () => {
      for (const release of releases) release();
    };
  },
});
