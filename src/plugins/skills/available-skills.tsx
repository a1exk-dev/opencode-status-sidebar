import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { SignRow } from '../../parts/sign-row.tsx';
import type { ListedSkill } from './skill-list.ts';

// The number of the available skills, below a blank row. A left click opens the list of these skills. With no available
// skill, it draws nothing.
export function AvailableSkills(props: {
  readonly each: ReadonlyArray<ListedSkill>;
  readonly children: (skill: ListedSkill) => JSX.Element;
}): JSX.Element {
  // The list starts closed. The Plugin does not store this state, and a change of the skills does not change it.
  const [open, setOpen] = createSignal(false);
  return (
    <Show when={props.each.length > 0}>
      <box width="100%" marginTop={1}>
        <SignRow
          text={`${props.each.length} more available`}
          open={open()}
          onToggle={() => setOpen(!open())}
        />
      </box>
      <Show when={open()}>
        <For each={props.each}>{(skill): JSX.Element => props.children(skill)}</For>
      </Show>
    </Show>
  );
}
