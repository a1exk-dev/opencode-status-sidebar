// PROTOTYPE, throw away. Branch prototype/status-line-host-footer.
// Question: how does the Status line look with the host spinner and interrupt text on the left,
// and the host subagent, shell, and script counts, then the speed stats, on the right?
// Needs `-opencode.prompt.footer` in `plugins` of cli.json, else the host footer draws its own right side too.
import type { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { buildLine, formatKey, leftSegments } from './layout.ts';
import { turnStats } from './stats.ts';
import type { StreamedText } from './turn.ts';
import { addStreamedText, EMPTY_TURN, turnFromMessages } from './turn.ts';

type Ctx = Plugin.Context;

// Copy of `ownedJobs` and `busyCounts` of opencode v2.5.1 (`util/session.ts`, `routes/session/composer/tabs.ts`).
function ownedJobs(jobs: ReadonlyArray<any>, sessionID: string, parentID: (id: string) => string | undefined) {
  return jobs.filter((job) => {
    const seen = new Set<string>();
    let current: string | undefined = job.kind === 'subagent' ? job.childSessionID : job.sessionID;
    while (current && !seen.has(current)) {
      if (current === sessionID) return true;
      seen.add(current);
      current = parentID(current) ?? (job.kind === 'subagent' && current === job.childSessionID ? job.sessionID : undefined);
    }
    return false;
  });
}

function busyCounts(ctx: Ctx, sessionID: string) {
  const jobs = ctx.data.job.list(sessionID);
  return {
    scripts: jobs.filter((job: any) => job.kind === 'codemode' && job.sessionID === sessionID).length,
    subagents: ctx.data.session
      .family(sessionID)
      .filter(
        (id) =>
          id !== sessionID &&
          (ctx.data.session.status(id) === 'running' ||
            ownedJobs(jobs, id, (sid) => ctx.data.session.get(sid)?.parentID).length > 0),
      ).length,
    shells: ctx.data.shell.list(ctx.location).filter((shell: any) => shell.metadata.sessionID === sessionID).length,
  };
}

function busyTab(c: { scripts: number; subagents: number; shells: number }) {
  if (c.subagents) return 'subagents';
  if (c.scripts) return 'scripts';
  if (c.shells) return 'shell';
  return 'subagents';
}

const label = (count: number, noun: string) => (count ? `${count} ${noun}${count === 1 ? '' : 's'}` : undefined);

export function claimPrototypeStatusLine(ctx: Ctx, sessionID: string): void {
  const [turn, setTurn] = createSignal(EMPTY_TURN);
  createEffect(() => {
    const messages = ctx.data.session.message.list(sessionID);
    setTurn((previous) => turnFromMessages(messages, previous));
  });
  const addText = (event: { readonly data: StreamedText }): void => {
    setTurn((p) => addStreamedText(p, event.data));
  };
  onCleanup(ctx.data.on('session.text.delta', addText));
  onCleanup(ctx.data.on('session.reasoning.delta', addText));
  const shortcut = (id: string): string => formatKey(ctx.keymap.shortcuts(id)[0] ?? '');
  const running = createMemo(() => ctx.data.session.status(sessionID) === 'running');

  // LEFT: while idle, the key hint replaces the host status. While a reply runs, the Plugin releases the claim,
  // so the host draws its own spinner and `esc interrupt` / `esc again to interrupt`.
  createEffect(() => {
    if (running()) return;
    onCleanup(
      ctx.ui.slot({
        replace: 'prompt.footer.status',
        render: (input): JSX.Element => (
          <box flexGrow={1} flexShrink={1} minWidth={0} flexDirection="row">
            <Show
              when={input.mode === 'shell'}
              fallback={
                <text fg={ctx.theme.text.base} wrapMode="none">
                  {shortcut('command.palette.show')} <span style={{ fg: ctx.theme.text.muted }}>commands</span>
                </text>
              }
            >
              <text fg={ctx.theme.text.base} wrapMode="none">
                esc <span style={{ fg: ctx.theme.text.muted }}>exit shell mode</span>
              </text>
            </Show>
          </box>
        ),
      }),
    );
  });

  // RIGHT: the host counts, then the speed stats.
  const [tick, setTick] = createSignal(0);
  createEffect(() => {
    if (!running()) return;
    const timer = setInterval(() => setTick((n) => n + 1), 250);
    onCleanup(() => clearInterval(timer));
  });
  onCleanup(
    ctx.ui.slot({
      append: 'prompt.footer',
      render: (): JSX.Element => {
        const [hover, setHover] = createSignal(false);
        const counts = createMemo(() => busyCounts(ctx, sessionID));
        const live = createMemo(() =>
          [label(counts().scripts, 'script'), label(counts().subagents, 'subagent'), label(counts().shells, 'shell')].filter(
            (item): item is string => Boolean(item),
          ),
        );
        const stats = createMemo(() => {
          tick();
          const line = buildLine(turnStats(turn(), Date.now()), false, { interrupt: '', commands: '' }, false);
          return leftSegments(line);
        });
        return (
          <box flexDirection="row" flexShrink={0}>
            <Show when={live().length > 0}>
              <box
                flexShrink={0}
                onMouseOver={() => setHover(true)}
                onMouseOut={() => setHover(false)}
                onMouseUp={() => ctx.keymap.dispatch('session.child.first', busyTab(counts()))}
              >
                <text fg={hover() ? ctx.theme.text.base : ctx.theme.text.muted} wrapMode="none">
                  <Show when={shortcut('session.child.first')}>
                    {(key: () => string) => <span style={{ fg: ctx.theme.text.base }}>{key()} </span>}
                  </Show>
                  {live().join(' · ')}
                </text>
              </box>
              <text fg={ctx.theme.text.muted} wrapMode="none">
                {' · '}
              </text>
            </Show>
            <text wrapMode="none">
              {stats().map((s) => (
                <span style={{ fg: s.tone === 'base' ? ctx.theme.text.base : ctx.theme.text.muted }}>{s.text}</span>
              ))}
            </text>
          </box>
        );
      },
    }),
  );
}
