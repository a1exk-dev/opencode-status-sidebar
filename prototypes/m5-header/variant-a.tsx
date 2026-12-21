// PROTOTYPE variant A: the claude-tui look, with the changes that the Operator selected:
// a path and a branch of 2 rows, and an icon for a worktree.
import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import { color, type HeaderProps, Row, symbols, WIDTH, wrapEnd, wrapPath } from './kit.tsx';

const BRANCH = '\ue725';
const WORKTREE = '\u{f0645}';

export function VariantA(props: HeaderProps): JSX.Element {
  const theme = props.theme;
  const icon = (glyph: string) => ({ text: `${glyph} `, tone: 'muted' as const });
  return (
    <box width="100%">
      <For each={wrapPath(props.git.path, WIDTH)}>
        {(line) => <Row theme={theme} left={[{ text: line, tone: 'base', bold: true }]} />}
      </For>
      <Show when={props.git.repo} keyed>
        {(repo) => {
          const right = repo.detached ? 'detached' : '';
          const counts = symbols(repo, true, '  ');
          return (
            <>
              <text> </text>
              <For each={wrapEnd(repo.branch, WIDTH - 2)}>
                {(line, index) => (
                  <Row theme={theme}
                    left={[index() === 0 ? icon(repo.worktreeOf ? WORKTREE : BRANCH) : { text: '  ', tone: 'muted' }, { text: line, tone: 'base' }]}
                    right={[{ text: right, tone: 'warning' }]} />
                )}
              </For>
              <Show when={counts.length > 0}><Row theme={theme} left={[icon('\ue702'), ...counts]} /></Show>
              <Show when={repo.added + repo.removed > 0}>
                <Row theme={theme} left={[icon('\ue728'), { text: `+${repo.added}`, tone: 'success' }, { text: ` -${repo.removed}`, tone: 'error' }, { text: ' lines changed', tone: 'muted' }]} />
              </Show>
            </>
          );
        }}
      </Show>
      <text fg={color(theme, 'faint')}>{` \n${'═'.repeat(WIDTH)}\n `}</text>
    </box>
  );
}
