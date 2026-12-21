// PROTOTYPE, wipe me. 4 variants of the Header. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createSignal, For, Match, Switch } from 'solid-js';
import { type Git, readLive, STATES } from './data.ts';
import { click, color, Row, WIDTH } from './kit.tsx';
import { VariantA } from './variant-a.tsx';
import { VariantB } from './variant-b.tsx';
import { VariantC } from './variant-c.tsx';
import { VariantD } from './variant-d.tsx';

const VARIANTS = ['A', 'B', 'C', 'D'];
const NAMES = ['claude-tui', '2 rows', 'words', 'card'];
const PLUGINS = [['Context', '9%'], ['Todo', '3/12'], ['MCP', '2/5']] as const;

export default Plugin.define({
  id: 'prototype.header',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant, setVariant] = createSignal(Math.max(0, VARIANTS.indexOf(process.env['PROTO_VARIANT'] ?? 'A')));
    const [state, setState] = createSignal(0);
    const [live, setLive] = createSignal<Git>({ path: '…' });
    const refresh = (): void => void readLive(process.env['PROTO_LIVE'] ?? process.cwd()).then(setLive);
    refresh();
    const timer = setInterval(refresh, 5000);
    const names = [...STATES.map((item) => item.name), 'live'];
    const git = (): Git => STATES[state()]?.git ?? live();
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
    const releases = [
      context.ui.slot({
        replace: 'sidebar.content',
        render: () => (
          <box width="100%">
            <Switch>
              <Match when={variant() === 0}><VariantA theme={theme} git={git()} /></Match>
              <Match when={variant() === 1}><VariantB theme={theme} git={git()} /></Match>
              <Match when={variant() === 2}><VariantC theme={theme} git={git()} /></Match>
              <Match when={variant() === 3}><VariantD theme={theme} git={git()} /></Match>
            </Switch>
            <For each={PLUGINS}>
              {([title, right], index) => (
                <>
                  {index() > 0 ? <text fg={color(theme, 'faint')}>{'─'.repeat(WIDTH)}</text> : null}
                  <Row theme={theme} left={[{ text: '▶\uFE0E ', tone: 'muted' }, { text: `${title}:`, tone: 'base', bold: true }]} right={[{ text: right, tone: 'muted' }]} />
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
            <Switcher label={`${VARIANTS[variant()]} (${NAMES[variant()]})`} go={(step) => setVariant((variant() + step + 4) % 4)} />
            <Switcher label={`state: ${names[state()]}`} go={(step) => setState((state() + step + names.length) % names.length)} />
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
