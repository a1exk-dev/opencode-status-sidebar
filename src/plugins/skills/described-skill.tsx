import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { GAP } from '../../parts/mark.tsx';
import { useToggleClick } from '../../parts/toggle-click.ts';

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
  const onToggle = useToggleClick(() => {
    if (props.description !== undefined) {
      props.onToggle();
    }
  });
  return (
    <box width="100%" onMouseDown={onToggle}>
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
