// PROTOTYPE, wipe me. 4 layouts of the settings view in 1 dialog. See README.md.
import type { JSX } from '@opentui/solid';
import { useRenderer, useTerminalDimensions } from '@opentui/solid';
import { createEffect, createSignal, For, Show } from 'solid-js';
import {
  changedCount, enabledOf, IDS, isChanged, isOrderChanged, MODE, move, order, ownOf, reset, resetAll, resetOrder,
  resetText, type Setting, SIDEBAR, startOf, step, textOf, titleOf, valueOf,
} from './settings.ts';

const NAMES = ['A levels (/ctui)', 'B flat list', 'C two panes', 'D table'];
const EYE = '\uf06e';
const EYE_OFF = '\uf070';
const DOT = '•';
// The variant and the position stay when the dialog closes.
const [variant, setVariant] = createSignal(Math.max(0, 'ABCD'.indexOf(process.env['PROTO_VARIANT'] ?? 'A')));
const [centered, setCentered] = createSignal(true);

type Keys = ReadonlyArray<readonly [string, string]>;
type Bind = { bind: string; run: () => unknown };
// A row that the pointer or the keys can select. `id` of a Sidebar plugin row makes `k`, `j`, and `x` work.
type Row = {
  key: string;
  label: string;
  setting?: Setting;
  plugin?: string;
  heading?: boolean;
  enter?: () => void;
  right?: () => string;
  reset?: () => void;
  changed?: () => boolean;
  resetNote?: () => string;
  help: () => string;
};

export function SettingsView(props: { context: any; close: () => void }): JSX.Element {
  const theme = props.context.theme.surface('dialog');
  const accent = () => props.context.theme.hue.accent[500];
  const size = useTerminalDimensions();
  const renderer = useRenderer();
  const width = (): number => Math.min(60, size().width - 2) - 4;
  // The rows that remain for the list: the screen, minus the title, the help, the keys, the switcher, and the gaps.
  const room = (rows: number): number =>
    Math.max(3, Math.min(rows, (centered() ? size().height : Math.floor(size().height * 0.75)) - 13));
  createEffect(() => props.context.ui.dialog.set({ size: 'medium', centered: centered() }));

  const click = (run: () => void) => (): void => {
    if (!renderer.getSelection()?.getSelectedText()) run();
  };
  const keys = (binds: () => Bind[]): void =>
    props.context.keymap.layer(() => ({
      mode: 'modal',
      commands: binds().map(({ bind, run }) => ({ bind, title: bind, group: 'Settings', run })),
    }));
  keys(() => [
    ...NAMES.map((_, index) => ({ bind: String(index + 1), run: () => void setVariant(index) })),
    { bind: '0', run: () => void setCentered(!centered()) },
  ]);

  const T = (p: { children: any; fg?: any; bold?: boolean; bg?: any }): JSX.Element => (
    <text wrapMode="none" selectable={false} flexShrink={0} fg={p.fg ?? theme.text.base} {...(p.bg ? { bg: p.bg } : {})}>
      {p.bold ? <b>{p.children}</b> : p.children}
    </text>
  );
  const Title = (p: { crumbs: string[] }): JSX.Element => (
    <box flexDirection="row" width="100%">
      <T bold>Status sidebar settings</T>
      <For each={p.crumbs}>{(crumb) => <><T fg={theme.text.muted}> › </T><T bold>{crumb}</T></>}</For>
      <box flexGrow={1} />
      <box onMouseUp={props.close}><T fg={theme.text.muted}>esc</T></box>
    </box>
  );
  const Line = (p: { glyph: string }): JSX.Element => <T fg={theme.text.faint}>{p.glyph.repeat(width())}</T>;
  const KeysRow = (p: { keys: Keys }): JSX.Element => (
    <box flexDirection="row" flexWrap="wrap" columnGap={2}>
      <For each={p.keys}>
        {([key, label]) => <box flexDirection="row" flexShrink={0}><T>{key}</T><T fg={theme.text.muted}>{` ${label}`}</T></box>}
      </For>
    </box>
  );
  const Help = (p: { row: Row | undefined }): JSX.Element => (
    <box height={2} flexShrink={0}>
      <T fg={theme.text.muted}>{p.row?.help() ?? ''}</T>
      <T fg={accent()}>{p.row?.changed?.() ? `${DOT} changed, ${p.row.setting ? resetText(p.row.setting) : (p.row.resetNote?.() ?? 'reset: default')}` : ''}</T>
    </box>
  );
  const Switcher = (): JSX.Element => (
    <box flexDirection="row" flexShrink={0} width="100%" backgroundColor={accent()}>
      <T fg={props.context.theme.background.base}>{` PROTOTYPE 1-4: ${NAMES[variant()]} · 0: ${centered() ? 'center' : 'top at 1/4'} `}</T>
    </box>
  );
  // The step arrows of the selected value. Each arrow and the value take a click.
  const Stepper = (p: { setting: Setting; selected: boolean; fg?: any }): JSX.Element => (
    <box flexDirection="row" flexShrink={0}>
      <T fg={accent()}>{isChanged(p.setting) ? `${DOT} ` : ''}</T>
      <box onMouseUp={click(() => step(p.setting, -1))}><T fg={theme.text.muted}>{p.selected ? '‹ ' : '  '}</T></box>
      <box onMouseUp={click(() => step(p.setting, 1))}><T fg={p.fg ?? valueColor(p.setting)}>{textOf(valueOf(p.setting))}</T></box>
      <box onMouseUp={click(() => step(p.setting, 1))}><T fg={theme.text.muted}>{p.selected ? ' ›' : '  '}</T></box>
    </box>
  );
  const valueColor = (s: Setting): any => {
    const value = valueOf(s);
    return value === true ? theme.text.feedback.success.base : value === false ? theme.text.faint : theme.text.base;
  };
  const Eye = (p: { id: string }): JSX.Element => {
    const on = () => valueOf(enabledOf(p.id)) === true;
    return (
      <box flexShrink={0} width={3} onMouseUp={click(() => step(enabledOf(p.id)))}>
        <T fg={on() ? theme.text.feedback.success.base : theme.text.faint}>{on() ? EYE : EYE_OFF}</T>
      </box>
    );
  };
  // Shows only on the selected row: the mouse has no other way to move a Sidebar plugin.
  const MoveButtons = (p: { id: string; show: boolean }): JSX.Element => (
    <Show when={p.show}>
      <box flexDirection="row" flexShrink={0} gap={1} marginRight={2}>
        <box onMouseUp={click(() => move(p.id, -1))}><T fg={accent()}>▲</T></box>
        <box onMouseUp={click(() => move(p.id, 1))}><T fg={accent()}>▼</T></box>
      </box>
    </Show>
  );

  const settingRow = (setting: Setting, label = setting.label): Row => ({
    key: setting.key, label, setting,
    enter: () => step(setting),
    reset: () => reset(setting),
    changed: () => isChanged(setting),
    help: () => setting.help,
  });
  const [asked, setAsked] = createSignal(false);
  const orderRow: Row = {
    key: 'order', label: 'Sequence', right: () => (isOrderChanged() ? 'changed' : 'default'),
    enter: () => setLevel('plugins'), reset: resetOrder, changed: isOrderChanged,
    help: () => 'k and j in the list change it. r here resets it.',
  };
  const resetRow: Row = {
    key: 'resetAll', label: 'Reset all',
    right: () => (asked() ? `enter: reset ${changedCount()}, esc: cancel` : `${changedCount()} changed`),
    enter: () => {
      if (asked()) resetAll();
      setAsked(!asked() && changedCount() > 0);
    },
    help: () => (asked() ? 'Deletes all saved values. It does not change cli.json.' : 'Brings back the values of cli.json and the defaults.'),
  };
  // `back` gives false at the top, so that opencode closes the dialog.
  const escape = (back?: () => void): Bind => ({
    bind: 'escape',
    run: () => {
      if (asked()) return void setAsked(false);
      if (back) return void back();
      return false;
    },
  });

  // The selected row by key, so that it stays selected after a move.
  const cursor = (rows: () => Row[], first?: string) => {
    const [key, setKey] = createSignal(first);
    const current = (): Row | undefined => rows().find((r) => r.key === key()) ?? rows().find((r) => !r.heading);
    // Without a stored key, a move of the first row selects a different row.
    createEffect(() => { const now = current()?.key; if (now !== key()) setKey(now); });
    const go = (by: number): void => {
      const list = rows().filter((r) => !r.heading);
      const at = list.findIndex((r) => r.key === current()?.key);
      setAsked(false);
      setKey(list[(at + by + list.length) % list.length]?.key);
    };
    return { current, go, select: (next: string) => { if (next !== current()?.key) setAsked(false); setKey(next); } };
  };
  const List = (p: { rows: Row[]; selected: string | undefined; render: (row: Row) => JSX.Element }): JSX.Element => {
    let box: any;
    createEffect(() => {
      const key = p.selected;
      p.rows.length;
      order();
      queueMicrotask(() => key && box?.scrollChildIntoView(`row-${key}`));
    });
    return (
      <scrollbox ref={(b: any) => { box = b; }} height={room(p.rows.length)} scrollbarOptions={{ visible: false }}>
        <For each={p.rows.map((r) => r.key)}>
          {(key) => (
            <box id={`row-${key}`} width="100%" height={1} flexShrink={0}>
              <Show when={p.rows.find((r) => r.key === key)}>{(row: () => Row) => p.render(row())}</Show>
            </box>
          )}
        </For>
      </scrollbox>
    );
  };
  const common = (c: ReturnType<typeof cursor>): Bind[] => [
    { bind: 'up', run: () => c.go(-1) },
    { bind: 'down', run: () => c.go(1) },
    { bind: 'return', run: () => c.current()?.enter?.() },
    { bind: 'space', run: () => c.current()?.enter?.() },
    { bind: 'r', run: () => c.current()?.reset?.() },
  ];
  const pluginKeys = (id: () => string | undefined): Bind[] => [
    { bind: 'x', run: () => { const p = id(); if (p) step(enabledOf(p)); } },
    { bind: 'k', run: () => { const p = id(); if (p) move(p, -1); } },
    { bind: 'j', run: () => { const p = id(); if (p) move(p, 1); } },
  ];
  const sideways = (setting: () => Setting | undefined): Bind[] => [
    { bind: 'left', run: () => { const s = setting(); if (s) step(s, -1); } },
    { bind: 'right', run: () => { const s = setting(); if (s) step(s, 1); } },
  ];

  // A: the /ctui menu. Top, then the Sidebar plugins, then the settings of 1 Sidebar plugin.
  const [level, setLevel] = createSignal('top');
  const VariantA = (): JSX.Element => {
    const rows = (): Row[] => {
      if (level() === 'top') {
        const on = () => IDS.filter((id) => valueOf(enabledOf(id)) === true).length;
        return [
          { key: 'plugins', label: 'Sidebar plugins', right: () => `${on()}/${IDS.length} ›`, enter: () => setLevel('plugins'), help: () => 'On and off, the sequence, and the settings of each one.' },
          orderRow, settingRow(SIDEBAR), settingRow(MODE), resetRow,
        ];
      }
      if (level() === 'plugins') {
        return order().map((id) => ({
          key: id, label: titleOf(id), plugin: id,
          right: () => `${textOf(valueOf(startOf(id)))} ›`,
          enter: () => setLevel(id),
          reset: () => reset(enabledOf(id)),
          resetNote: () => (isChanged(enabledOf(id)) ? resetText(enabledOf(id)) : 'enter shows the changed settings'),
          changed: () => isChanged(enabledOf(id)) || [startOf(id), ...ownOf(id)].some(isChanged),
          help: () => 'enter opens the settings of this Sidebar plugin.',
        }));
      }
      return [startOf(level()), ...ownOf(level())].map((s) => settingRow(s));
    };
    const c = cursor(rows);
    const back = (): void => {
      const from = level();
      setLevel(from === 'plugins' ? 'top' : 'plugins');
      c.select(from);
    };
    keys(() => [
      ...common(c), ...pluginKeys(() => c.current()?.plugin), ...sideways(() => c.current()?.setting),
      escape(level() === 'top' ? undefined : back),
    ]);
    const footer = (): Keys => {
      if (level() === 'top') return [['↑↓', 'select'], ['enter', 'open/change'], ['r', 'reset'], ['esc', 'close']];
      if (level() === 'plugins') return [['↑↓', 'select'], ['enter', 'settings'], ['x', 'on/off'], ['k/j', 'move'], ['esc', 'back']];
      return [['↑↓', 'select'], ['enter', 'change'], ['r', 'reset'], ['esc', 'back']];
    };
    return (
      <>
        <Title crumbs={level() === 'top' ? [] : level() === 'plugins' ? ['Plugins'] : ['Plugins', titleOf(level())]} />
        <Line glyph="═" />
        <List rows={rows()} selected={c.current()?.key} render={(row) => {
          const on = () => c.current()?.key === row.key;
          return (
            <box flexDirection="row" width="100%" onMouseMove={() => c.select(row.key)}>
              <T fg={on() ? accent() : theme.text.faint}>› </T>
              <Show when={row.plugin}><Eye id={row.plugin!} /></Show>
              <box flexGrow={1} onMouseUp={click(() => row.enter?.())}><T bold={on()} fg={on() ? accent() : theme.text.base}>{row.label}</T></box>
              <Show when={row.plugin}><MoveButtons id={row.plugin!} show={on()} /></Show>
              <Show when={row.setting} fallback={
                <box onMouseUp={click(() => row.enter?.())}><T fg={theme.text.muted}>{(row.changed?.() ? `${DOT} ` : '') + (row.right?.() ?? '')}</T></box>
              }><Stepper setting={row.setting!} selected={on()} /></Show>
            </box>
          );
        }} />
        <Help row={c.current()} />
        <Line glyph="─" />
        <KeysRow keys={footer()} />
      </>
    );
  };

  const highlight = (on: boolean): any => (on ? accent() : undefined);
  const inverse = (on: boolean, base: any): any => (on ? props.context.theme.background.base : base);

  // B: 1 flat list with each setting, in the look of the opencode lists.
  const VariantB = (): JSX.Element => {
    const rows = (): Row[] => [
      settingRow(SIDEBAR), settingRow(MODE), orderRow,
      ...order().flatMap((id): Row[] => [
        { ...settingRow(enabledOf(id), titleOf(id)), plugin: id },
        ...[startOf(id), ...ownOf(id)].map((s) => settingRow(s, `   ${s.label}`)),
      ]),
      resetRow,
    ];
    const c = cursor(rows);
    keys(() => [...common(c), ...pluginKeys(() => c.current()?.plugin ?? c.current()?.setting?.key.split('.')[0]), ...sideways(() => c.current()?.setting), escape()]);
    return (
      <>
        <Title crumbs={[]} />
        <List rows={rows()} selected={c.current()?.key} render={(row) => {
          const on = () => c.current()?.key === row.key;
          return (
            <box flexDirection="row" width="100%" paddingLeft={1} paddingRight={1} backgroundColor={highlight(on())} onMouseMove={() => c.select(row.key)}>
              <box flexGrow={1} onMouseUp={click(() => row.enter?.())}>
                <T bold={!!row.plugin} fg={inverse(on(), row.label.startsWith(' ') ? theme.text.muted : theme.text.base)}>{row.label}</T>
              </box>
              <Show when={row.plugin && on()}>
                <box flexDirection="row" gap={1} marginRight={2}>
                  <box onMouseUp={click(() => move(row.plugin!, -1))}><T fg={inverse(true, 0)}>▲</T></box>
                  <box onMouseUp={click(() => move(row.plugin!, 1))}><T fg={inverse(true, 0)}>▼</T></box>
                </box>
              </Show>
              <box onMouseUp={click(() => row.enter?.())}>
                <T fg={inverse(on(), row.setting ? valueColor(row.setting) : theme.text.muted)}>
                  {(row.changed?.() ? `${DOT} ` : '') + (row.setting ? textOf(valueOf(row.setting)) : row.right?.())}
                </T>
              </box>
            </box>
          );
        }} />
        <Help row={c.current()} />
        <KeysRow keys={[['↑↓', 'select'], ['←→', 'change'], ['x', 'on/off'], ['k/j', 'move'], ['r', 'reset'], ['esc', 'close']]} />
      </>
    );
  };

  // C: the Sidebar plugins at the left, the settings of the selected one at the right.
  const VariantC = (): JSX.Element => {
    const [pane, setPane] = createSignal<'left' | 'right'>('left');
    const left = (): Row[] => [
      { key: 'general', label: 'General', help: () => 'The settings of the Sidebar.' },
      ...order().map((id): Row => ({
        key: id, label: titleOf(id), plugin: id, reset: () => reset(enabledOf(id)),
        changed: () => [enabledOf(id), startOf(id), ...ownOf(id)].some(isChanged),
        help: () => 'x turns it on or off. k and j move it.',
      })),
    ];
    const a = cursor(left);
    const right = (): Row[] => {
      const id = a.current()?.plugin;
      return id ? [enabledOf(id), startOf(id), ...ownOf(id)].map((s) => settingRow(s)) : [settingRow(SIDEBAR), settingRow(MODE), orderRow, resetRow];
    };
    const b = cursor(right);
    const active = () => (pane() === 'left' ? a : b);
    const swap = (): void => void setPane(pane() === 'left' ? 'right' : 'left');
    keys(() => [
      { bind: 'up', run: () => active().go(-1) },
      { bind: 'down', run: () => active().go(1) },
      { bind: 'tab', run: swap },
      { bind: 'return', run: () => (pane() === 'left' ? setPane('right') : b.current()?.enter?.()) },
      { bind: 'space', run: () => { const id = a.current()?.plugin; if (pane() === 'right') b.current()?.enter?.(); else if (id) step(enabledOf(id)); } },
      { bind: 'right', run: () => { const s = b.current()?.setting; if (pane() === 'left') setPane('right'); else if (s) step(s); } },
      { bind: 'left', run: () => { const s = b.current()?.setting; if (pane() === 'right' && s) step(s, -1); } },
      { bind: 'r', run: () => active().current()?.reset?.() },
      ...pluginKeys(() => a.current()?.plugin),
      escape(pane() === 'right' ? () => setPane('left') : undefined),
    ]);
    return (
      <>
        <Title crumbs={[]} />
        <box flexDirection="row" width="100%">
          <box width={24} flexShrink={0}>
            <List rows={left()} selected={a.current()?.key} render={(row) => {
              const on = () => a.current()?.key === row.key;
              const full = () => on() && pane() === 'left';
              return (
                <box flexDirection="row" width="100%" paddingRight={1} backgroundColor={highlight(full())} onMouseUp={click(() => { a.select(row.key); setPane('left'); })}>
                  <Show when={row.plugin} fallback={<T>{'   '}</T>}>
                    <box width={3} onMouseUp={click(() => step(enabledOf(row.plugin!)))}>
                      <T fg={inverse(full(), valueOf(enabledOf(row.plugin!)) ? theme.text.feedback.success.base : theme.text.faint)}>
                        {valueOf(enabledOf(row.plugin!)) ? EYE : EYE_OFF}
                      </T>
                    </box>
                  </Show>
                  <T bold={on()} fg={inverse(full(), on() ? accent() : theme.text.base)}>{row.label}</T>
                  <box flexGrow={1} />
                  <T fg={inverse(full(), accent())}>{row.changed?.() ? DOT : ''}</T>
                </box>
              );
            }} />
          </box>
          <box width={3} flexShrink={0} alignItems="center"><For each={left().slice(0, room(left().length))}>{() => <T fg={theme.text.faint}>│</T>}</For></box>
          <box flexGrow={1} flexShrink={1}>
            <For each={right().map((r) => r.key)}>
              {(key) => (
                <Show when={right().find((r) => r.key === key)}>
                  {(row: () => Row) => {
                    const on = () => pane() === 'right' && b.current()?.key === key;
                    return (
                      <box flexDirection="row" width="100%" height={1} onMouseDown={() => { b.select(key); setPane('right'); }}>
                        <box flexGrow={1} onMouseUp={click(() => row().enter?.())}><T bold={on()} fg={on() ? accent() : theme.text.base}>{row().label}</T></box>
                        <Show when={row().setting} fallback={<box onMouseUp={click(() => row().enter?.())}><T fg={theme.text.muted}>{row().right?.()}</T></box>}>
                          <Stepper setting={row().setting!} selected={on()} />
                        </Show>
                      </box>
                    );
                  }}
                </Show>
              )}
            </For>
            <Show when={a.current()?.plugin}>
              {(id: () => string) => (
                <box flexDirection="row" height={1} gap={1}>
                  <box flexGrow={1}><T>Position</T></box>
                  <box onMouseUp={click(() => move(id(), -1))}><T fg={accent()}>▲</T></box>
                  <T fg={theme.text.muted}>{`${order().indexOf(id()) + 1}/${IDS.length}`}</T>
                  <box onMouseUp={click(() => move(id(), 1))}><T fg={accent()}>▼</T></box>
                </box>
              )}
            </Show>
          </box>
        </box>
        <Help row={active().current()} />
        <KeysRow keys={pane() === 'left'
          ? [['↑↓', 'select'], ['→', 'settings'], ['x', 'on/off'], ['k/j', 'move'], ['esc', 'close']]
          : [['↑↓', 'select'], ['←→', 'change'], ['r', 'reset'], ['tab', 'plugins'], ['esc', 'back']]} />
      </>
    );
  };

  // D: 1 row for each Sidebar plugin and 1 column for each setting. The keys move a cell cursor.
  const VariantD = (): JSX.Element => {
    const COLUMNS = [{ name: 'Show', width: 6 }, { name: 'Start', width: 10 }, { name: 'Rows', width: 6 }, { name: 'Toasts', width: 7 }];
    const cell = (id: string, column: number): Setting | undefined =>
      [enabledOf(id), startOf(id), ownOf(id).find((s) => s.label === 'Row limit'), ownOf(id).find((s) => s.label === 'Toasts')][column];
    const [column, setColumn] = createSignal(0);
    const rows = (): Row[] => [
      ...order().map((id): Row => ({ key: id, label: titleOf(id), plugin: id, help: () => '' })),
      settingRow(SIDEBAR), settingRow(MODE), orderRow, resetRow,
    ];
    const c = cursor(rows);
    const at = (): Setting | undefined => {
      const id = c.current()?.plugin;
      return id ? cell(id, column()) : c.current()?.setting;
    };
    const helpRow = (): Row | undefined => {
      const s = at();
      return s ? settingRow(s) : c.current()?.plugin ? { key: '', label: '', help: () => 'This Sidebar plugin does not have this setting.' } : c.current();
    };
    const run = (): void => { const s = at(); if (s) step(s); else c.current()?.enter?.(); };
    const sidewise = (by: number) => (): void => {
      const s = c.current()?.setting;
      if (c.current()?.plugin) setColumn((column() + by + COLUMNS.length) % COLUMNS.length);
      else if (s) step(s, by);
    };
    keys(() => [
      { bind: 'up', run: () => c.go(-1) }, { bind: 'down', run: () => c.go(1) },
      { bind: 'left', run: sidewise(-1) }, { bind: 'right', run: sidewise(1) },
      { bind: 'return', run }, { bind: 'space', run },
      { bind: '+', run }, { bind: '-', run: () => { const s = at(); if (s) step(s, -1); } },
      { bind: 'r', run: () => { const s = at(); if (s) reset(s); else c.current()?.reset?.(); } },
      ...pluginKeys(() => c.current()?.plugin),
      escape(),
    ]);
    const Cell = (p: { id: string; column: number; width: number }): JSX.Element => {
      const s = () => cell(p.id, p.column);
      const on = () => c.current()?.key === p.id && column() === p.column;
      return (
        <box width={p.width} flexShrink={0} backgroundColor={highlight(on())}
          onMouseUp={click(() => { c.select(p.id); setColumn(p.column); const x = s(); if (x) step(x); })}>
          <Show when={s()} fallback={<T fg={inverse(on(), theme.text.faint)}>·</T>}>
            {(x: () => Setting) => <T fg={inverse(on(), valueColor(x()))}>{textOf(valueOf(x())) + (isChanged(x()) ? ` ${DOT}` : '')}</T>}
          </Show>
        </box>
      );
    };
    return (
      <>
        <Title crumbs={[]} />
        <box>
          <box flexDirection="row" width="100%">
            <box flexGrow={1} />
            <For each={COLUMNS}>{(col) => <box width={col.width} flexShrink={0}><T fg={theme.text.muted}>{col.name}</T></box>}</For>
          </box>
          <List rows={rows()} selected={c.current()?.key} render={(row) => {
            const on = () => c.current()?.key === row.key;
            return (
              <box flexDirection="row" width="100%">
                <box flexGrow={1} flexShrink={1} onMouseUp={click(() => { c.select(row.key); if (!row.plugin) row.enter?.(); })}>
                  <T bold={on()} fg={on() ? accent() : theme.text.base}>{row.label}</T>
                </box>
                <Show when={row.plugin} fallback={
                  <Show when={row.setting} fallback={<box onMouseUp={click(() => { c.select(row.key); row.enter?.(); })}><T fg={theme.text.muted}>{row.right?.()}</T></box>}>
                    <box onMouseDown={() => c.select(row.key)}><Stepper setting={row.setting!} selected={on()} /></box>
                  </Show>
                }>
                  <MoveButtons id={row.plugin!} show={on()} />
                  <For each={COLUMNS}>{(col, index) => <Cell id={row.plugin!} column={index()} width={col.width} />}</For>
                </Show>
              </box>
            );
          }} />
        </box>
        <Help row={helpRow()} />
        <KeysRow keys={[['↑↓←→', 'select'], ['enter', 'change'], ['x', 'on/off'], ['k/j', 'move'], ['r', 'reset'], ['esc', 'close']]} />
      </>
    );
  };

  const VARIANTS = [VariantA, VariantB, VariantC, VariantD];
  return (
    <box paddingLeft={2} paddingRight={2} paddingBottom={1} gap={1}>
      <Show when={variant() + 1} keyed>{(n: number) => <box gap={1}>{VARIANTS[n - 1]!()}</box>}</Show>
      <Switcher />
    </box>
  );
}
