// PROTOTYPE variant D: a filled card with no rule. A chip holds the branch, and a bar shows the changed lines.
import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { color, cutEnd, cutStart, type HeaderProps, Row, WIDTH } from './kit.tsx';

const INNER = WIDTH - 2;
export function VariantD(props: HeaderProps): JSX.Element {
  const theme = props.theme;
  const repo = () => props.git.repo;
  const chip = () => (repo()?.detached ? 'warning' : repo()?.worktreeOf ? 'success' : 'accent') as 'warning' | 'success' | 'accent';
  const files = (): number => (repo()?.staged ?? 0) + (repo()?.modified ?? 0) + (repo()?.untracked ?? 0);
  const sentence = (): string => {
    const value = repo();
    if (!value) return '';
    const parts = [files() ? `${files()} files changed` : 'clean'];
    if (value.ahead) parts.push(`${value.ahead} ahead`);
    if (value.behind) parts.push(`${value.behind} behind`);
    return cutEnd(parts.join(' · '), INNER);
  };
  const green = (): number => {
    const value = repo();
    if (!value) return 0;
    return Math.min(9, Math.max(value.added ? 1 : 0, Math.round((10 * value.added) / (value.added + value.removed))));
  };
  return (
    <box width="100%">
      <box width="100%" backgroundColor={theme.background.raised.base} paddingLeft={1} paddingRight={1}>
        <Row theme={theme} left={[{ text: cutStart(props.git.path, INNER), tone: 'base', bold: true }]} />
        <Show when={repo()} keyed>
          {(value) => (
            <>
              <box flexDirection="row">
                <box backgroundColor={color(theme, chip())}>
                  <text wrapMode="none" fg={theme.background.base}>
                    {` ${cutEnd(value.branch, INNER - 2 - (value.worktreeOf || value.detached ? 9 : 0))} `}
                  </text>
                </box>
                <text wrapMode="none" fg={color(theme, 'muted')}>{value.worktreeOf ? ' worktree' : value.detached ? ' detached' : ''}</text>
              </box>
              <Row theme={theme} left={[{ text: sentence(), tone: 'muted' }]} />
              <Show when={value.added + value.removed > 0}>
                <Row theme={theme}
                  left={[{ text: '■'.repeat(green()), tone: 'success' }, { text: '■'.repeat(10 - green()), tone: 'error' }]}
                  right={[{ text: `+${value.added}`, tone: 'success' }, { text: ` -${value.removed}`, tone: 'error' }]} />
              </Show>
            </>
          )}
        </Show>
      </box>
      <text> </text>
    </box>
  );
}
