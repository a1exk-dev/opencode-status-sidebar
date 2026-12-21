// PROTOTYPE, wipe me. 5 variants of the todo Sidebar plugin. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { list, NAMES } from './data.ts';
import { CANCELLED, click, color, EMPTY, HINTS, type Input, ORDERS, type Part, Row, WIDTH } from './kit.tsx';
import { D2 } from './variant-d2.tsx';
import { A, B, C, D } from './variants.tsx';

const VARIANTS = [A, B, C, D, D2];
const KEYS = ['A', 'B', 'C', 'D', 'D2'];

export default Plugin.define({
  id: 'prototype.todo',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant, setVariant] = createSignal(Math.max(0, KEYS.indexOf(process.env['PROTO_VARIANT'] ?? 'D2')));
    const [state, setState] = createSignal(0);
    const [folded, setFolded] = createSignal(false);
    const [open, setOpen] = createSignal(false);
    const [order, setOrder] = createSignal(0);
    const [cancelled, setCancelled] = createSignal(0);
    const [empty, setEmpty] = createSignal(0);
    const [hint, setHint] = createSignal(0);
    const [now, setNow] = createSignal(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    const second = createMemo(() => Math.floor(now() / 1000) * 1000);
    const current = createMemo(() => list(state(), second()));
    const items = createMemo(() => (current().items ?? []).filter((item) => item.status !== 'cancelled' || CANCELLED[cancelled()] !== 'hidden'));
    const input: Input = {
      get items() { return items(); },
      get look() { return { order: ORDERS[order()]!, cancelled: CANCELLED[cancelled()]!, hint: hint() === 0, frame: Math.floor(now() / 100) % 8 }; },
    };
    const none = () => items().length === 0;
    const text = () => (current().toolOff ? 'todowrite is off' : 'no tasks yet');
    const right = (): ReadonlyArray<Part> => {
      if (none()) return EMPTY[empty()] === 'title row only' ? [{ text: current().toolOff ? 'off' : '–', tone: 'faint' }] : [];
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
            <Row theme={theme} left={title('▶\uFE0E', 'Speed')} right={[{ text: '48 t/s', tone: 'muted' }]} />
            <Show when={!none() || EMPTY[empty()] !== 'no Sidebar plugin'}>
              <Rule mark="─" />
              <box width="100%" onMouseDown={click(() => setFolded(!folded()))}>
                <Row theme={theme} left={title(folded() ? '▶\uFE0E' : '▼', 'Todo')} right={right()} />
              </box>
              <Show when={!folded() && !(none() && EMPTY[empty()] === 'title row only')}>
                <text> </text>
                <box paddingLeft={2} width="100%">
                  <Show when={!none()} fallback={<Row theme={theme} left={[{ text: text(), tone: 'muted' }]} />}>
                    <Show when={VARIANTS[variant()]} keyed>
                      {(item) => <item.body theme={theme} items={input.items} look={input.look} open={open()} toggle={() => setOpen(!open())} />}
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
          <box gap={1}>
            <Switcher label={`${KEYS[variant()]} (${VARIANTS[variant()]!.name})`} go={cycle(variant, setVariant, KEYS.length)} />
            <Switcher label={`state: ${NAMES[state()]}`} go={cycle(state, setState, NAMES.length)} />
            <Switcher label={`long list: ${ORDERS[order()]}`} go={cycle(order, setOrder, ORDERS.length)} />
            <Switcher label={`cancelled: ${CANCELLED[cancelled()]}`} go={cycle(cancelled, setCancelled, CANCELLED.length)} />
            <Switcher label={`hint: ${HINTS[hint()]}`} go={cycle(hint, setHint, HINTS.length)} />
            <Switcher label={`empty: ${EMPTY[empty()]}`} go={cycle(empty, setEmpty, EMPTY.length)} />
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
