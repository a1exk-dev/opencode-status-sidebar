// PROTOTYPE, wipe me. 5 variants of the skills Sidebar plugin. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { list, NAMES } from './data.ts';
import { click, color, DETAILS, EMPTY, FOLDED, ICONS, type Input, ORDERS, type Part, Row, SUBAGENTS, WIDTH } from './kit.tsx';
import { A, B, C, D, D2 } from './variants.tsx';

const VARIANTS = [A, B, C, D, D2];
const KEYS = ['A', 'B', 'C', 'D', 'D2'];

export default Plugin.define({
  id: 'prototype.skills',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant] = createSignal(Math.max(0, KEYS.indexOf(process.env['PROTO_VARIANT'] ?? 'D2')));
    const [state, setState] = createSignal(1);
    const [folded, setFolded] = createSignal(false);
    const [open, setOpen] = createSignal(false);
    const [order, setOrder] = createSignal(0);
    const [subagents, setSubagents] = createSignal(1);
    const [icons, setIcons] = createSignal(0);
    const [short, setShort] = createSignal(0);
    const [empty] = createSignal(0);
    const [detail] = createSignal(0);
    const [now, setNow] = createSignal(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    const second = createMemo(() => Math.floor(now() / 1000) * 1000);
    const current = createMemo(() => list(state(), second()));
    const used = createMemo(() => {
      const own = current().used.filter((skill) => SUBAGENTS[subagents()] !== 'hidden' || skill.by.includes('main'));
      if (ORDERS[order()] === 'A to Z') return own.toSorted((a, b) => a.name.localeCompare(b.name));
      return ORDERS[order()] === 'newest first' ? own.toReversed() : own;
    });
    const input: Input = {
      get used() { return used(); },
      get available() { return current().available; },
      get look() { return { detail: DETAILS[detail()]!, subagents: SUBAGENTS[subagents()]!, icons: ICONS[icons()]!, folded: FOLDED[short()]!, frame: Math.floor(now() / 100) % 8 }; },
    };
    // Variant D always has the available skills.
    const none = () => used().length === 0 && !KEYS[variant()]!.startsWith('D');
    const right = (): ReadonlyArray<Part> => {
      if (none()) return EMPTY[empty()] === 'title row only' ? [{ text: '0', tone: 'faint' }] : [];
      return folded() ? VARIANTS[variant()]!.folded(input) : VARIANTS[variant()]!.expanded(input);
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
    const cycle = (get: () => number, set: (value: number) => void, length: number) => (step: number): void => set((get() + step + length) % length);
    const title = (mark: string, name: string): ReadonlyArray<Part> => [
      { text: `${mark} `, tone: 'muted' },
      { text: `${name}:`, tone: 'base', bold: true },
    ];
    const Rule = (props: { mark: string }): JSX.Element => <text fg={color(theme, 'faint')}>{props.mark.repeat(WIDTH)}</text>;
    const releases = [
      context.ui.slot({
        replace: 'sidebar.content',
        render: () => (
          <box width="100%">
            <Row theme={theme} left={[{ text: '~/Projects/opencode-status-sidebar', tone: 'base', bold: true }]} />
            <Rule mark="═" />
            <Row theme={theme} left={title('▶\uFE0E', 'Context')} right={[{ text: '124k / 200k  ', tone: 'muted' }, { text: '62%', tone: 'warning' }]} />
            <Rule mark="─" />
            <Row theme={theme} left={title('▶\uFE0E', 'Todo')} right={[{ text: '3/11', tone: 'muted' }]} />
            <Show when={!none() || EMPTY[empty()] !== 'no Sidebar plugin'}>
              <Rule mark="─" />
              <box width="100%" onMouseDown={click(() => setFolded(!folded()))}>
                <Row theme={theme} left={title(folded() ? '▶\uFE0E' : '▼', 'Skills')} right={right()} />
              </box>
              <Show when={!folded() && !(none() && EMPTY[empty()] === 'title row only')}>
                <text> </text>
                <box paddingLeft={2} width="100%">
                  <Show when={!none()} fallback={<Row theme={theme} left={[{ text: 'no skills used yet', tone: 'muted' }]} />}>
                    <Show when={VARIANTS[variant()]} keyed>
                      {(item) => <item.body theme={theme} used={input.used} available={input.available} look={input.look} open={open()} toggle={() => setOpen(!open())} />}
                    </Show>
                  </Show>
                </box>
                <text> </text>
              </Show>
            </Show>
            <Rule mark="─" />
            <Row theme={theme} left={title('▶\uFE0E', 'MCP')} right={[{ text: '2/5', tone: 'muted' }]} />
          </box>
        ),
      }),
      context.ui.slot({
        replace: 'sidebar.footer',
        render: () => (
          <box gap={0}>
            <Switcher label={`state: ${NAMES[state()]}`} go={cycle(state, setState, NAMES.length)} />
            <Switcher label={`order: ${ORDERS[order()]}`} go={cycle(order, setOrder, ORDERS.length)} />
            <Switcher label={`subagents: ${SUBAGENTS[subagents()]}`} go={(step) => { setState(1); cycle(subagents, setSubagents, SUBAGENTS.length)(step); }} />
            <Switcher label={`icons: ${ICONS[icons()]}`} go={cycle(icons, setIcons, ICONS.length)} />
            <Switcher label={`folded: ${FOLDED[short()]}`} go={cycle(short, setShort, FOLDED.length)} />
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
