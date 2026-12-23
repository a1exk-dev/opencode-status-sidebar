import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useReleaseClick } from '../parts/release-click.ts';
import type { SidebarTheme } from '../theme.ts';
import { Cell } from './cell.tsx';
import type { Row } from './row.ts';

// The mark of a changed setting.
export const CHANGED = '•';

// The Nerd Font signs of a Sidebar plugin that is on or off: an eye, and an eye with a line.
const EYE_ON = '\uF06E';
const EYE_OFF = '\uF070';

// A part of a row with its own click.
function ClickCell(props: {
  readonly text: string;
  readonly color: RGBA;
  readonly onClick: () => void;
}): JSX.Element {
  const click = useReleaseClick(() => {
    props.onClick();
  });
  return (
    <box flexShrink={0} {...click}>
      <Cell text={props.text} color={props.color} />
    </box>
  );
}

// One row of the list: the eye and the label at the left, and the signs of a move, the mark, and the value at the right.
export function RowView(props: {
  readonly id: string;
  readonly row: Row;
  readonly selected: boolean;
  readonly theme: SidebarTheme;
  readonly onSelect: () => void;
}): JSX.Element {
  const accent = (): RGBA => props.theme.hue.accent[500];
  const enter = (): void => {
    props.row.enter();
  };
  const label = useReleaseClick(enter);
  const valueColor = (): RGBA =>
    ({
      on: props.theme.text.feedback.success.base,
      off: props.theme.text.faint,
      plain: props.theme.text.base,
      muted: props.theme.text.muted,
    })[props.row.value().tone];
  // The space of the 2 signs stays while the row is not selected, so the value does not move.
  const sign = (text: string): string => (props.selected ? text : ' '.repeat(text.length));
  return (
    <box
      id={props.id}
      flexDirection="row"
      flexShrink={0}
      width="100%"
      height={1}
      // The list can scroll below a pointer that does not move, so `onMouseOver` selects an incorrect row.
      onMouseMove={() => {
        props.onSelect();
      }}
      onMouseDown={() => {
        props.onSelect();
      }}
    >
      <ClickCell
        text="› "
        color={props.selected ? accent() : props.theme.text.faint}
        onClick={enter}
      />
      <Show when={props.row.toggle}>
        {(toggle: () => NonNullable<Row['toggle']>): JSX.Element => (
          <ClickCell
            text={`${toggle().isOn() ? EYE_ON : EYE_OFF} `}
            color={
              toggle().isOn() ? props.theme.text.feedback.success.base : props.theme.text.faint
            }
            onClick={() => {
              toggle().run();
            }}
          />
        )}
      </Show>
      <box flexDirection="row" flexGrow={1} {...label}>
        <Cell
          text={props.row.label}
          color={props.selected ? accent() : props.theme.text.base}
          bold={props.selected}
        />
      </box>
      <Show when={props.selected && props.row.move}>
        {(move: () => NonNullable<Row['move']>): JSX.Element => (
          <box flexDirection="row" flexShrink={0}>
            <ClickCell text="▲ " color={accent()} onClick={() => move()(-1)} />
            <ClickCell text="▼ " color={accent()} onClick={() => move()(1)} />
            <ClickCell text=" " color={accent()} onClick={enter} />
          </box>
        )}
      </Show>
      <Show when={props.row.change?.changed()}>
        <ClickCell text={`${CHANGED} `} color={accent()} onClick={enter} />
      </Show>
      <Show when={props.row.step !== undefined}>
        <ClickCell
          text={sign('‹ ')}
          color={props.theme.text.muted}
          onClick={() => props.row.step?.(-1)}
        />
      </Show>
      <ClickCell text={props.row.value().text} color={valueColor()} onClick={enter} />
      <Show when={props.row.step !== undefined}>
        <ClickCell
          text={sign(' ›')}
          color={props.theme.text.muted}
          onClick={() => props.row.step?.(1)}
        />
      </Show>
    </box>
  );
}
