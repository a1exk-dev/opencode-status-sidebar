import type { BoxRenderable, ScrollBoxRenderable } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useTerminalDimensions } from '@opentui/solid';
import { createEffect, createSignal, For } from 'solid-js';
import type { Host, KeymapCommand } from '../host.ts';
import { Rule } from '../parts/rule.tsx';
import type { SidebarTheme } from '../theme.ts';
import { Cell } from './cell.tsx';
import type { Level } from './level.ts';
import { CHANGED, RowView } from './row-view.tsx';
import type { Row } from './row.ts';

const MIN_LIST_ROWS = 3;

// The rows of the dialog without the list and the keys: the title row, the 2 rules, the 2 lines of the help, and the blank rows.
const FIXED_ROWS = 12;

const HELP_ROWS = 2;

const command = (bind: string, title: string, run: () => void): KeymapCommand => ({
  bind,
  title,
  group: 'Status sidebar settings',
  run,
});

const elementID = (row: Row): string => `settings-row-${row.id}`;

// The list, the help, and the keys of one level. The dialog draws the title row above it.
export function LevelView(props: {
  readonly level: Level;
  readonly keymap: Pick<Host['keymap'], 'layer'>;
  readonly theme: SidebarTheme;
}): JSX.Element {
  const size = useTerminalDimensions();
  const [keyRows, setKeyRows] = createSignal(1);
  const [selectedID, setSelectedID] = createSignal(props.level.rows()[0]?.id);
  const selected = (): Row | undefined =>
    props.level.rows().find(({ id }) => id === selectedID()) ?? props.level.rows()[0];
  const listRows = (): number =>
    Math.min(
      props.level.rows().length,
      Math.max(MIN_LIST_ROWS, size().height - FIXED_ROWS - keyRows()),
    );
  const go = (by: 1 | -1): void => {
    const rows = props.level.rows();
    const index = rows.findIndex(({ id }) => id === selected()?.id);
    setSelectedID(rows.at((index + by) % rows.length)?.id);
  };
  const [list, setList] = createSignal<ScrollBoxRenderable>();
  const showSelected = (): void => {
    const row = selected();
    if (row !== undefined) {
      list()?.scrollChildIntoView(elementID(row));
    }
  };
  createEffect(showSelected);
  props.keymap.layer(() => ({
    // Only this mode is active while a dialog is open. opencode closes the dialog with `esc`.
    mode: 'modal',
    commands: [
      command('up', 'Previous row', () => {
        go(-1);
      }),
      command('down', 'Next row', () => {
        go(1);
      }),
      command('return', 'Open or change', () => selected()?.enter()),
      command('space', 'Open or change', () => selected()?.enter()),
      command('left', 'Previous value', () => selected()?.step?.(-1)),
      command('right', 'Next value', () => selected()?.step?.(1)),
      command('r', 'Reset', () => selected()?.change?.reset()),
    ],
  }));
  const change = (): string => {
    const value = selected()?.change;
    return value?.changed() ? `${CHANGED} changed, ${value.note()}` : '';
  };
  return (
    <>
      <scrollbox
        ref={(box: ScrollBoxRenderable) => {
          setList(box);
        }}
        flexShrink={0}
        height={listRows()}
        scrollbarOptions={{ visible: false }}
        // A lower screen makes the list lower only in the next layout.
        onSizeChange={showSelected}
      >
        <For each={props.level.rows()}>
          {(row): JSX.Element => (
            <RowView
              id={elementID(row)}
              row={row}
              selected={row === selected()}
              theme={props.theme}
              onSelect={() => {
                setSelectedID(row.id);
              }}
            />
          )}
        </For>
      </scrollbox>
      <box flexShrink={0} height={HELP_ROWS} overflow="hidden">
        <Cell text={selected()?.help() ?? ''} color={props.theme.text.muted} />
        <Cell text={change()} color={props.theme.hue.accent[500]} />
      </box>
      <Rule glyph="─" color={props.theme.text.faint} />
      <box
        flexDirection="row"
        flexShrink={0}
        flexWrap="wrap"
        columnGap={2}
        onSizeChange={function onSizeChange(this: BoxRenderable) {
          setKeyRows(this.height);
        }}
      >
        <For each={props.level.keys}>
          {({ key, action }): JSX.Element => (
            <box flexDirection="row" flexShrink={0}>
              <Cell text={`${key} `} color={props.theme.text.base} />
              <Cell text={action} color={props.theme.text.muted} />
            </box>
          )}
        </For>
      </box>
    </>
  );
}
