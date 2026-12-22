// PROTOTYPE, wipe me. 4 variants of the agents and shells Sidebar plugin. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, Show } from 'solid-js';
import { list, NAMES, type Task } from './data.ts';
import { click, color, DETAILS, EMPTIES, Ended, FOLDS, folded, FRONTS, type Input, KEEPS, NESTS, type Part, REASONS, Row, running, WIDTH } from './kit.tsx';
import { A, B, C, D } from './variants.tsx';

const VARIANTS = [A, B, C, D];
const KEYS = ['A', 'B', 'C', 'D'];

export default Plugin.define({
  id: 'prototype.agents',
  setup: (context: any) => {
    const theme = context.theme;
    const option = (values: ReadonlyArray<string>, first = 0) => {
      const [get, set] = createSignal(first);
      return { get, value: () => values[get()]! as any, go: (step: number) => { set((get() + step + values.length) % values.length); } };
    };
    const variant = option(KEYS, Math.max(0, KEYS.indexOf(process.env['PROTO_VARIANT'] ?? 'C')));
    const state = option(NAMES);
    const detail = option(DETAILS);
    const nest = option(NESTS);
    const front = option(FRONTS);
    const reason = option(REASONS);
    const keep = option(KEEPS);
    const fold = option(FOLDS, 2);
    const empty = option(EMPTIES);
    const [closed, setClosed] = createSignal(false);
    const [last, setLast] = createSignal('click a row');
    const [now, setNow] = createSignal(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    const second = createMemo(() => Math.floor(now() / 1000) * 1000);
    const tasks = createMemo(() => list(state.get(), second()).filter((task) => front.value() === 'shown' || !task.foreground));
    const input: Input = {
      get tasks() { return tasks(); },
      get look() { return { detail: detail.value(), nest: nest.value(), reason: reason.value(), keep: keep.value(), fold: fold.value(), frame: Math.floor(now() / 100) % 8 }; },
    };
    const go = (task: Task): void => { setLast(task.kind === 'shell' ? `output of ${task.name}` : `session of ${task.name}`); };
    const right = (): ReadonlyArray<Part> => {
      if (closed()) return folded(input);
      const live = running(tasks()).length;
      return live ? [{ text: `${live} running`, tone: 'muted' }] : [];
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
            <Row theme={theme} left={title('▶\uFE0E', 'MCP')} right={[{ text: '\u{f0159}  1', tone: 'error' }, { text: '  ×21', tone: 'muted' }]} />
            <Show when={tasks().length > 0 || empty.value() === 'text row'}>
              <Rule mark="─" />
              <box width="100%" onMouseDown={click(() => setClosed(!closed()))}>
                <Row theme={theme} left={title(closed() ? '▶\uFE0E' : '▼', 'Agents & shells')} right={right()} />
              </box>
              <Show when={!closed()}>
                <text> </text>
                <box paddingLeft={2} width="100%">
                  <Show when={running(tasks()).length === 0}>
                    <Row theme={theme} left={[{ text: 'nothing running', tone: 'muted' }]} />
                    <Show when={tasks().length > 0}><text> </text></Show>
                  </Show>
                  <Show when={VARIANTS[variant.get()]} keyed>
                    {(item) => <item.rows theme={theme} tasks={input.tasks} look={input.look} go={go} />}
                  </Show>
                  <Ended theme={theme} tasks={input.tasks} look={input.look} go={go} />
                </box>
                <text> </text>
              </Show>
            </Show>
          </box>
        ),
      }),
      context.ui.slot({
        replace: 'sidebar.footer',
        render: () => (
          <box gap={0}>
            <text wrapMode="none" fg={color(theme, 'faint')}>{`→ ${last()}`.slice(0, WIDTH)}</text>
            <Switcher label={`${variant.value()}: ${VARIANTS[variant.get()]!.name}`} go={variant.go} />
            <Switcher label={`state: ${state.value()}`} go={state.go} />
            <Switcher label={`detail (A): ${detail.value()}`} go={detail.go} />
            <Switcher label={`nested: ${nest.value()}`} go={nest.go} />
            <Switcher label={`foreground: ${front.value()}`} go={front.go} />
            <Switcher label={`reason: ${reason.value()}`} go={reason.go} />
            <Switcher label={`ended: ${keep.value()}`} go={keep.go} />
            <Switcher label={`folded: ${fold.value()}`} go={fold.go} />
            <Switcher label={`nothing: ${empty.value()}`} go={empty.go} />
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
