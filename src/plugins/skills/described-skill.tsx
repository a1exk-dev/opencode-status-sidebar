import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { onLeftClick } from '../../parts/left-click.ts';
import { GAP } from '../../parts/mark.tsx';

// The columns before the name of a skill: the icon and its gap.
const INDENT = 1 + GAP.length;

// The row of a skill, with the complete description below the name while it is open. A left click on a skill with no
// description does nothing.
export function DescribedSkill(props: {
  readonly description: string | undefined;
  readonly open: boolean;
  readonly onToggle: () => void;
  // The row of the skill.
  readonly children: JSX.Element;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  return (
    <box
      width="100%"
      onMouseDown={onLeftClick(() => {
        if (props.description !== undefined) {
          props.onToggle();
        }
        // A second fast click at the same position selects a word.
        renderer.clearSelection();
      })}
    >
      {props.children}
      <Show when={props.open && props.description}>
        {(description: () => string): JSX.Element => (
          <box width="100%" paddingLeft={INDENT}>
            <text wrapMode="word" fg={parts.theme.text.muted}>
              {description()}
            </text>
          </box>
        )}
      </Show>
    </box>
  );
}
