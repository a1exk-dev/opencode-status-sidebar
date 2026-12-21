// PROTOTYPE variant C: words and no symbols. The rows do not move when the git state changes.
import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { cutEnd, type HeaderProps, initials, type Part, Row, type Tone, WIDTH } from './kit.tsx';

export function VariantC(props: HeaderProps): JSX.Element {
  const theme = props.theme;
  const Line = (line: { label: string; value: ReadonlyArray<Part> }): JSX.Element => (
    <Row theme={theme} left={[{ text: line.label, tone: 'muted' }]} right={line.value} />
  );
  const words = (items: ReadonlyArray<readonly [number, string, Tone]>, none: string): Array<Part> => {
    const shown = items.filter(([count]) => count > 0);
    if (shown.length === 0) return [{ text: none, tone: 'faint' }];
    return shown.map(([count, word, tone], index) => ({ text: `${index ? ', ' : ''}${count} ${word}`, tone }));
  };
  return (
    <box width="100%">
      <Line label="Path" value={[{ text: initials(props.git.path, WIDTH - 9), tone: 'base' }]} />
      <Show when={props.git.repo} keyed fallback={<Line label="Git" value={[{ text: 'no repo', tone: 'faint' }]} />}>
        {(repo) => (
          <>
            <Line label={repo.detached ? 'Commit' : repo.worktreeOf ? 'Worktree' : 'Branch'}
              value={[{ text: cutEnd(repo.branch, WIDTH - 10), tone: repo.detached ? 'warning' : 'base' }]} />
            <Line label="Remote" value={repo.ahead === undefined
              ? [{ text: repo.detached ? 'detached' : 'no upstream', tone: 'faint' }]
              : words([[repo.ahead, 'ahead', 'base'], [repo.behind ?? 0, 'behind', 'warning']], 'in sync')} />
            <Line label="Files" value={words([[repo.staged, 'staged', 'success'], [repo.modified, 'mod', 'warning'], [repo.untracked, 'new', 'muted']], 'clean')} />
            <Line label="Lines" value={repo.added + repo.removed === 0
              ? [{ text: 'no change', tone: 'faint' }]
              : [{ text: `+${repo.added}`, tone: 'success' }, { text: ` -${repo.removed}`, tone: 'error' }]} />
            <Line label="Stashes" value={[{ text: String(repo.stashes), tone: repo.stashes ? 'accent' : 'faint' }]} />
          </>
        )}
      </Show>
      <text> </text>
    </box>
  );
}
