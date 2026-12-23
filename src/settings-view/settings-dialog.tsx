import type { JSX } from '@opentui/solid';
import type { Host } from '../host.ts';
import { useReleaseClick } from '../parts/release-click.ts';
import { Rule } from '../parts/rule.tsx';
import type { SettingsEditor } from '../settings/settings.ts';
import type { SidebarTheme } from '../theme.ts';
import { Cell } from './cell.tsx';
import { LevelView } from './level-view.tsx';
import { topLevel } from './top-level.ts';

const PADDING = 2;

// The title row and the current level.
export function SettingsDialog(props: {
  readonly keymap: Pick<Host['keymap'], 'layer'>;
  readonly theme: SidebarTheme;
  readonly edit: SettingsEditor;
  readonly onClose: () => void;
}): JSX.Element {
  const level = topLevel(props.edit);
  const close = useReleaseClick(() => {
    props.onClose();
  });
  return (
    <box paddingLeft={PADDING} paddingRight={PADDING} paddingBottom={1} gap={1}>
      <box flexDirection="row" flexShrink={0} justifyContent="space-between">
        <Cell text="Status sidebar settings" color={props.theme.text.base} bold />
        <box flexShrink={0} {...close}>
          <Cell text="esc" color={props.theme.text.muted} />
        </box>
      </box>
      <Rule glyph="═" color={props.theme.text.faint} />
      <LevelView level={level} keymap={props.keymap} theme={props.theme} />
    </box>
  );
}
