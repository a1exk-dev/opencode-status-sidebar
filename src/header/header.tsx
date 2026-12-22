import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createMemo, Index, Show } from 'solid-js';
import { columnsOf } from '../columns.ts';
import type { Label } from '../parts/label.ts';
import { Rule } from '../sidebar/rule.tsx';
import type { SidebarTheme } from '../theme.ts';
import { createWidth } from '../width.ts';
import { breakName, breakPath } from './break-text.ts';
import type { GitState } from './git-state.ts';

// The Nerd Font icons of the git rows.
const BRANCH = '\uE725';
const WORKTREE = '\u{F0645}';
const COUNTS = '\uE702';
const LINES = '\uE728';

// The gap between 2 counts, and the gap when the counts do not fit the width.
const GAP = '  ';
const SHORT_GAP = ' ';

// The start of a git row: the icon and 1 space.
const iconText = (icon: string): string => `${icon} `;

// The counts that show, in their sequence.
function countLabels(git: GitState, theme: SidebarTheme): ReadonlyArray<Label> {
  const { base, muted, feedback } = theme.text;
  const upstream =
    git.upstream === undefined
      ? []
      : [
          { text: `↑${git.upstream.ahead}`, color: base },
          { text: `↓${git.upstream.behind}`, color: base },
        ];
  const counts = [
    { glyph: '+', count: git.staged, color: feedback.success.base },
    { glyph: '!', count: git.modified, color: feedback.warning.base },
    { glyph: '?', count: git.untracked, color: muted },
    { glyph: '≡', count: git.stashes, color: theme.hue.accent[500] },
  ];
  return [
    ...upstream,
    ...counts.flatMap(({ glyph, count, color }) =>
      count > 0 ? [{ text: `${glyph}${count}`, color }] : [],
    ),
  ];
}

function lineLabels(git: GitState, theme: SidebarTheme): ReadonlyArray<Label> {
  const { muted, feedback } = theme.text;
  return [
    { text: `+${git.added}`, color: feedback.success.base },
    { text: `-${git.removed}`, color: feedback.error.base },
    { text: 'lines changed', color: muted },
  ];
}

// The path of the session folder and its git state, with a rule below them.
export function Header(props: {
  readonly path: string | undefined;
  readonly git: GitState | undefined;
  readonly theme: SidebarTheme;
}): JSX.Element {
  const renderer = useRenderer();
  // Before the first layout, no text has a limit, and the box clips it.
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const pathRows = createMemo(() =>
    props.path === undefined ? [] : breakPath(props.path, measured.width(), renderer.widthMethod),
  );
  return (
    <box width="100%" overflow="hidden" onSizeChange={measured.onSizeChange}>
      <Index each={pathRows()}>
        {(row): JSX.Element => (
          <text wrapMode="none" fg={props.theme.text.base}>
            <b>{row()}</b>
          </text>
        )}
      </Index>
      <Show when={props.git}>
        {(git: () => GitState): JSX.Element => (
          <>
            <BlankRow theme={props.theme} />
            <GitRows git={git()} theme={props.theme} width={measured.width()} />
          </>
        )}
      </Show>
      <BlankRow theme={props.theme} />
      <Rule glyph="═" color={props.theme.text.faint} />
      <BlankRow theme={props.theme} />
    </box>
  );
}

function BlankRow(props: { readonly theme: SidebarTheme }): JSX.Element {
  return <text fg={props.theme.text.base}> </text>;
}

function GitRows(props: {
  readonly git: GitState;
  readonly theme: SidebarTheme;
  readonly width: number;
}): JSX.Element {
  const renderer = useRenderer();
  const columns = (text: string): number => columnsOf(text, renderer.widthMethod);
  const branchIcon = (): string => (props.git.worktree ? WORKTREE : BRANCH);
  const nameRows = createMemo(() =>
    breakName(
      props.git.branch,
      props.width - columns(iconText(branchIcon())),
      renderer.widthMethod,
    ),
  );
  const counts = createMemo(() => countLabels(props.git, props.theme));
  const countGap = createMemo(() => {
    const full = counts()
      .map(({ text }) => text)
      .join(GAP);
    return columns(iconText(COUNTS) + full) <= props.width ? GAP : SHORT_GAP;
  });
  return (
    <>
      <IconRow icon={branchIcon()} theme={props.theme}>
        <box flexGrow={1}>
          <Index each={nameRows()}>
            {(row): JSX.Element => (
              <text wrapMode="none" fg={props.theme.text.base}>
                {row()}
              </text>
            )}
          </Index>
        </box>
        <Show when={props.git.detached}>
          <text flexShrink={0} wrapMode="none" fg={props.theme.text.feedback.warning.base}>
            detached
          </text>
        </Show>
      </IconRow>
      <Show when={counts().length > 0}>
        <IconRow icon={COUNTS} theme={props.theme}>
          <Labels labels={counts()} gap={countGap()} />
        </IconRow>
      </Show>
      <Show when={props.git.added + props.git.removed > 0}>
        <IconRow icon={LINES} theme={props.theme}>
          <Labels labels={lineLabels(props.git, props.theme)} gap=" " />
        </IconRow>
      </Show>
    </>
  );
}

// One git row: the icon, 1 space, and the content.
function IconRow(props: {
  readonly icon: string;
  readonly theme: SidebarTheme;
  readonly children: JSX.Element;
}): JSX.Element {
  return (
    <box flexDirection="row" width="100%">
      <text flexShrink={0} wrapMode="none" fg={props.theme.text.muted}>
        {iconText(props.icon)}
      </text>
      {props.children}
    </box>
  );
}

function Labels(props: {
  readonly labels: ReadonlyArray<Label>;
  readonly gap: string;
}): JSX.Element {
  return (
    <Index each={props.labels}>
      {(label, index): JSX.Element => (
        <text
          flexShrink={0}
          marginLeft={index === 0 ? 0 : props.gap.length}
          wrapMode="none"
          fg={label().color}
        >
          {label().text}
        </text>
      )}
    </Index>
  );
}
