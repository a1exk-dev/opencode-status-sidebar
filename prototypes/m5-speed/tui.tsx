// PROTOTYPE, wipe me. 8 variants of the speed stats Sidebar plugin. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { NAMES, view } from './data.ts';
import { click, color, type Input, LABELS, LIVE, type Part, Row, WIDTH } from './kit.tsx';
import { A } from './variant-a.tsx';
import { B } from './variant-b.tsx';
import { C } from './variant-c.tsx';
import { D } from './variant-d.tsx';
import { D1, D2, D3, D4 } from './variant-d2.tsx';

const VARIANTS = [A, B, C, D, D1, D2, D3, D4];
const KEYS = ['A', 'B', 'C', 'D', 'D1', 'D2', 'D3', 'D4'];
const OTHERS = [['Todo', '3/12'], ['MCP', '2/5']] as const;

export default Plugin.define({
  id: 'prototype.speed',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant, setVariant] = createSignal(Math.max(0, KEYS.indexOf(process.env['PROTO_VARIANT'] ?? 'D2')));
    const [state, setState] = createSignal(0);
    const [folded, setFolded] = createSignal(false);
    const [live, setLive] = createSignal(0);
    const [names, setNames] = createSignal(0);
    const [now, setNow] = createSignal(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    // The mark moves 10 times each second. The values change 2 times each second.
    const input: Input = {
      get view() { return view(state(), Math.floor(now() / 500) * 500); },
      get look() { return { live: LIVE[live()]!, words: names() === 1, frame: Math.floor(now() / 100) % 8 }; },
    };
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
            <Row theme={theme} left={title('▶\uFE0E', 'Context')} right={[{ text: '124k / 200k  ', tone: 'muted' }, { text: '62%', tone: 'warning' }]} />
            <Rule mark="─" />
            <box width="100%" onMouseDown={click(() => setFolded(!folded()))}>
              <Row theme={theme} left={title(folded() ? '▶\uFE0E' : '▼', 'Speed')}
                right={folded() ? VARIANTS[variant()]!.folded(input) : VARIANTS[variant()]!.expanded(input)} />
            </box>
            <Show when={!folded()}>
              <text> </text>
              <box paddingLeft={2} width="100%">
                <Show when={VARIANTS[variant()]} keyed>{(item) => <item.body theme={theme} view={input.view} look={input.look} />}</Show>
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
            <Switcher label={`state: ${NAMES[state()]}`} go={(step) => setState((state() + step + NAMES.length) % NAMES.length)} />
            <Switcher label={`live: ${LIVE[live()]}`} go={(step) => setLive((live() + step + LIVE.length) % LIVE.length)} />
            <Switcher label={`names: ${LABELS[names()]}`} go={(step) => setNames((names() + step + LABELS.length) % LABELS.length)} />
          </box>
        ),
      }),
    ];
    // The sidebar shows only in a session. An empty session needs no model.
    void context.client.session.create({}).then((session: any) => {
      context.ui.router.navigate({ type: 'session', sessionID: session.id });
    });
    return () => {
      clearInterval(timer);
      for (const release of releases) release();
    };
  },
});
