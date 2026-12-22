import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { onLeftClick } from '../../parts/left-click.ts';
import type { ListedSkill } from './skill-list.ts';

// The number of the available skills, below a blank row. A left click opens the list of these skills. With no available
// skill, it draws nothing.
export function AvailableSkills(props: {
  readonly each: ReadonlyArray<ListedSkill>;
  readonly children: (skill: ListedSkill) => JSX.Element;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  // The list starts closed. The Plugin does not store this state, and a change of the skills does not change it.
  const [open, setOpen] = createSignal(false);
  return (
    <Show when={props.each.length > 0}>
      <box
        flexDirection="row"
        width="100%"
        marginTop={1}
        justifyContent="space-between"
        onMouseDown={onLeftClick(() => {
          setOpen(!open());
          // A second fast click at the same position selects a word.
          renderer.clearSelection();
        })}
      >
        <text wrapMode="none" fg={parts.theme.text.muted}>
          {`${props.each.length} more available`}
        </text>
        <text flexShrink={0} wrapMode="none" fg={parts.theme.text.muted}>
          {open() ? '−' : '+'}
        </text>
      </box>
      <Show when={open()}>
        <For each={props.each}>{(skill): JSX.Element => props.children(skill)}</For>
      </Show>
    </Show>
  );
}
