// PROTOTYPE, wipe me. 5 variants of the MCP Sidebar plugin. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { list, NAMES } from './data.ts';
import { CALLS, click, color, DETAILS, DISABLED, EMPTY, ERRORS, type Input, ORDERS, type Part, problemsFirst, Row, SIGNS, SORTS, START, WIDTH } from './kit.tsx';
import { A, B, C, C2, D } from './variants.tsx';

const VARIANTS = [A, B, C, D, C2];
const KEYS = ['A', 'B', 'C', 'D', 'C2'];

export default Plugin.define({
  id: 'prototype.mcp',
  setup: (context: any) => {
    const theme = context.theme;
    const [variant, setVariant] = createSignal(Math.max(0, KEYS.indexOf(process.env['PROTO_VARIANT'] ?? 'C2')));
    const [state, setState] = createSignal(0);
    const [folded, setFolded] = createSignal(false);
    const [open, setOpen] = createSignal(false);
    const [order, setOrder] = createSignal(0);
    const [disabled, setDisabled] = createSignal(0);
    const [errors, setErrors] = createSignal(0);
    const [detail, setDetail] = createSignal(0);
    const [empty, setEmpty] = createSignal(0);
    const [calls, setCalls] = createSignal(0);
    const [start, setStart] = createSignal(1);
    const [signs, setSigns] = createSignal(0);
    const [sort, setSort] = createSignal(0);
    const [now, setNow] = createSignal(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    const second = createMemo(() => Math.floor(now() / 1000) * 1000);
    const current = createMemo(() => list(state(), second()));
    const servers = createMemo(() => {
      const mode = DISABLED[disabled()];
      const own = ORDERS[order()] === 'problems first' ? problemsFirst(current()) : current();
      if (mode === 'hidden') return own.filter((server) => server.state !== 'disabled');
      return mode === 'last' ? own.toSorted((a, b) => Number(a.state === 'disabled') - Number(b.state === 'disabled')) : own;
    });
    const input: Input = {
      get servers() { return servers(); },
      get look() { return { detail: DETAILS[detail()]!, disabled: DISABLED[disabled()]!, errors: ERRORS[errors()]!, calls: CALLS[calls()]!, start: START[start()]!, signs: SIGNS[signs()]!, sort: SORTS[sort()]!, frame: Math.floor(now() / 100) % 8 }; },
    };
    const none = () => servers().length === 0;
    const right = (): ReadonlyArray<Part> => {
      if (none()) return EMPTY[empty()] === 'title row only' ? [{ text: '0/0', tone: 'faint' }] : [];
      if (!folded()) return VARIANTS[variant()]!.expanded(input);
      // The title takes 6 columns. When the wide form has no room, each gap gets 1 column shorter.
      const wide = VARIANTS[variant()]!.folded(input);
      return wide.reduce((total, part) => total + [...part.text].length, 0) <= WIDTH - 7 ? wide : wide.map((part) => ({ ...part, text: part.text.replaceAll('  ', ' ') }));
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
            <Row theme={theme} left={title('▶\uFE0E', 'Skills')} right={[{ text: '\u{f0013}  2  \u{f0256}  4', tone: 'muted' }]} />
            <Show when={!none() || EMPTY[empty()] !== 'no Sidebar plugin'}>
              <Rule mark="─" />
              <box width="100%" onMouseDown={click(() => setFolded(!folded()))}>
                <Row theme={theme} left={title(folded() ? '▶\uFE0E' : '▼', 'MCP')} right={right()} />
              </box>
              <Show when={!folded() && !(none() && EMPTY[empty()] === 'title row only')}>
                <text> </text>
                <box paddingLeft={2} width="100%">
                  <Show when={!none()} fallback={<Row theme={theme} left={[{ text: 'no MCP servers', tone: 'muted' }]} />}>
                    <Show when={VARIANTS[variant()]} keyed>
                      {(item) => <item.body theme={theme} servers={input.servers} look={input.look} open={open()} toggle={() => setOpen(!open())} />}
                    </Show>
                  </Show>
                </box>
                <text> </text>
              </Show>
            </Show>
            <Rule mark="─" />
            <Row theme={theme} left={title('▶\uFE0E', 'Agents')} right={[{ text: '1/2', tone: 'muted' }]} />
          </box>
        ),
      }),
      context.ui.slot({
        replace: 'sidebar.footer',
        render: () => (
          <box gap={0}>
            <Switcher label={`${KEYS[variant()]}: ${VARIANTS[variant()]!.name}`} go={cycle(variant, setVariant, KEYS.length)} />
            <Switcher label={`state: ${NAMES[state()]}`} go={cycle(state, setState, NAMES.length)} />
            <Switcher label={`${KEYS[variant()] === 'C2' ? 'not used' : 'detail (A)'}: ${DETAILS[detail()]}`} go={cycle(detail, setDetail, DETAILS.length)} />
            <Show when={KEYS[variant()] !== 'C2'}>
            <Switcher label={`error (A): ${ERRORS[errors()]}`} go={cycle(errors, setErrors, ERRORS.length)} />
            <Switcher label={`order (A, D): ${ORDERS[order()]}`} go={cycle(order, setOrder, ORDERS.length)} />
            <Switcher label={`off (A): ${DISABLED[disabled()]}`} go={cycle(disabled, setDisabled, DISABLED.length)} />
            </Show>
            <Show when={KEYS[variant()] === 'C2'}>
              <Switcher label={`rows: ${CALLS[calls()]}`} go={cycle(calls, setCalls, CALLS.length)} />
              <Switcher label={`start: ${START[start()]}`} go={cycle(start, setStart, START.length)} />
              <Switcher label={`sign: ${SIGNS[signs()]}`} go={cycle(signs, setSigns, SIGNS.length)} />
              <Switcher label={`sort: ${SORTS[sort()]}`} go={cycle(sort, setSort, SORTS.length)} />
            </Show>
            <Switcher label={`no server: ${EMPTY[empty()]}`} go={(step) => { setState(NAMES.length - 1); cycle(empty, setEmpty, EMPTY.length)(step); }} />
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
