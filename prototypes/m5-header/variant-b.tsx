// PROTOTYPE variant B: 2 rows. The name of the folder leads, and the counts are at the right of the branch.
import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { color, cutEnd, type HeaderProps, initials, partsWidth, Row, symbols, WIDTH } from './kit.tsx';

export function VariantB(props: HeaderProps): JSX.Element {
  const theme = props.theme;
  const name = (): string => cutEnd(props.git.path.split('/').pop() ?? '', WIDTH);
  const parent = (): string => {
    const room = WIDTH - name().length - 2;
    const text = initials(props.git.path.split('/').slice(0, -1).join('/'), Math.max(room, 1));
    return room < 3 ? '' : text;
  };
  return (
    <box width="100%">
      <Row theme={theme} left={[{ text: name(), tone: 'base', bold: true }]} right={[{ text: parent(), tone: 'faint' }]} />
      <Show when={props.git.repo} keyed fallback={<Row theme={theme} left={[{ text: 'no git repo', tone: 'faint' }]} />}>
        {(repo) => {
          const counts = symbols(repo, false, ' ');
          const right = counts.length > 0 ? counts : [{ text: '✓', tone: 'success' as const }];
          const mark = repo.detached ? '@' : repo.worktreeOf ? '⧉ ' : '';
          return (
            <Row theme={theme}
              left={[
                { text: mark, tone: repo.detached ? 'warning' : 'accent' },
                { text: cutEnd(repo.branch, WIDTH - mark.length - partsWidth(right) - 1), tone: repo.detached ? 'warning' : 'accent' },
              ]}
              right={right} />
          );
        }}
      </Show>
      <text fg={color(theme, 'faint')}>{'─'.repeat(WIDTH)}</text>
    </box>
  );
}
