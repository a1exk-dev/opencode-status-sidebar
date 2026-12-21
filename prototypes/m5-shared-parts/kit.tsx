// PROTOTYPE. The parts that all variants need: colors, the clock, the title row.
import type { MouseEvent, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { onAnimationTick } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';

export type Kit = {
  readonly theme: any;
  readonly motion: () => boolean;
  readonly percent: () => number;
  readonly nextPercent: () => void;
  readonly folded: (id: string) => boolean;
  readonly toggle: (id: string) => void;
};
export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';

export function tone(kit: Kit, name: Tone): RGBA {
  const theme = kit.theme;
  if (name === 'accent') return theme.hue.accent[500];
  if (name === 'base' || name === 'muted' || name === 'faint') return theme.text[name];
  return theme.text.feedback[name].base;
}

// The frame number of a moving mark. `still` is the frame when the motion is off.
export function createFrame(kit: Kit, fps: number, frames: number, still: number): () => number {
  const [frame, setFrame] = createSignal(0);
  onAnimationTick(
    () => (kit.motion() ? fps : undefined),
    (_delta: number, ticks: number) => setFrame((value) => (value + ticks) % frames),
  );
  return () => (kit.motion() ? frame() : still);
}

export const click = (run: () => void) => (event: MouseEvent): void => {
  if (event.button === 0) run();
};

export function Section(props: {
  readonly kit: Kit;
  readonly id: string;
  readonly title: string;
  readonly right: (folded: boolean) => JSX.Element;
  readonly children: JSX.Element;
}): JSX.Element {
  const folded = (): boolean => props.kit.folded(props.id);
  return (
    <box width="100%">
      <box flexDirection="row" width="100%" onMouseDown={click(() => props.kit.toggle(props.id))}>
        <text fg={tone(props.kit, 'muted')}>{folded() ? '▶\uFE0E' : '▼'}</text>
        <text flexGrow={1} flexShrink={1} wrapMode="none" truncate fg={tone(props.kit, 'base')}>
          <b>{` ${props.title}:`}</b>
        </text>
        <box flexShrink={0} flexDirection="row">{props.right(folded())}</box>
      </box>
      <Show when={!folded()}>
        <box paddingLeft={2} paddingTop={1}>{props.children}</box>
      </Show>
      <text fg={tone(props.kit, 'faint')}>{folded() ? '─'.repeat(37) : ` \n${'─'.repeat(37)}`}</text>
    </box>
  );
}

// `truncate` of OpenTUI cuts the middle. claude-tui cuts the end.
export const cutEnd = (text: string, width: number): string => (text.length <= width ? text : `${text.slice(0, width - 1)}…`);
