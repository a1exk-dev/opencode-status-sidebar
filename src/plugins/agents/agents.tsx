import { isDeepStrictEqual } from 'node:util';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, Show } from 'solid-js';
import type { SessionData } from '../../session-data.ts';
import type { RowLimit } from '../../settings/row-limit.ts';
import { ROW_LIMIT, rowCount } from '../../settings/row-limit.ts';
import { toggleSetting } from '../../settings/setting.ts';
import type { WorkControls } from '../../work-controls.ts';
import { createCountedSessions } from '../counted-sessions.ts';
import { knownMessages } from '../known-messages.ts';
import type { BuiltinSidebarPlugin } from '../plugin.ts';
import { Body } from './body.tsx';
import { countedSubagents, revertedSubagents } from './counted-subagents.ts';
import { WorkTally } from './title-row.tsx';
import type { WorkList } from './work-list.ts';
import { readWorkList, runningCount } from './work-list.ts';

function createWorkList(session: SessionData, controls: WorkControls): () => WorkList {
  const counted = createCountedSessions(session);
  createEffect(() => {
    // After a resume, opencode loads only the subagents that the current session started and those that run.
    for (const { sessionID } of counted().slice(1)) {
      controls.loadSubagent(sessionID);
    }
  });
  createEffect(() => {
    // The owner of a shell can be a subagent with no known call. The list shows the agent name of the owner.
    for (const { ownerID } of session.shells()) {
      if (ownerID !== session.sessionID()) {
        controls.loadSubagent(ownerID);
      }
    }
  });
  createEffect(() => {
    for (const sessionID of revertedSubagents(session)) {
      controls.reverted.add(sessionID);
    }
  });
  // The messages change many times while a reply runs. An equal list draws nothing again.
  const list = createMemo(
    () => readWorkList(session, countedSubagents(session, counted(), controls.reverted)),
    undefined,
    { equals: isDeepStrictEqual },
  );
  createEffect(() => {
    for (const { sessionID, end } of list().ended) {
      if (end.outcome === 'failed') {
        controls.rememberFailure(sessionID, knownMessages(session.subagent(sessionID)));
      }
    }
  });
  return list;
}

// The running subagents, the background shells, and the ended subagents of the session.
export const agentsPlugin: BuiltinSidebarPlugin<
  {
    readonly session: SessionData;
    readonly controls: WorkControls;
  },
  { readonly rowLimit: RowLimit; readonly toasts: boolean }
> = {
  id: 'agents',
  title: 'Agents & shells',
  settings: {
    rowLimit: ROW_LIMIT,
    // The TUI entry reads it, because the toasts also show while this Sidebar plugin is off.
    toasts: toggleSetting({
      label: 'Toasts',
      help: 'Shows a toast for each subagent and shell.',
      default: true,
    }),
  },
  create: ({ session, controls, settings }) => {
    session.ask('olderMessages');
    // The Sidebar calls each function inside the error boundary of the Sidebar plugin. Each of them makes its own list, so an
    // error in the list stays inside that boundary.
    return {
      render: (): JSX.Element => {
        const list = createWorkList(session, controls);
        return (
          // Each session gets its own body, so its lists start closed.
          <Show when={session.sessionID()} keyed>
            <Body
              list={list()}
              rowLimit={rowCount(settings.rowLimit())}
              onOpenSession={controls.openSession}
              onOpenOutput={controls.openOutput}
            />
          </Show>
        );
      },
      count: (): JSX.Element => {
        const list = createWorkList(session, controls);
        return (
          <Show when={runningCount(list())}>
            {(running: () => number): JSX.Element => <>{`${running()} running`}</>}
          </Show>
        );
      },
      summary: (): JSX.Element => {
        const list = createWorkList(session, controls);
        return <WorkTally list={list()} />;
      },
    };
  },
};
