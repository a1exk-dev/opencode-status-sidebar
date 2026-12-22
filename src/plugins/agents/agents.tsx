import { isDeepStrictEqual } from 'node:util';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, Show } from 'solid-js';
import type { SessionData } from '../../session-data.ts';
import { createCountedSessions } from '../counted-sessions.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { Body } from './body.tsx';
import { createCountSubagents } from './counted-subagents.ts';
import { WorkTally } from './title-row.tsx';
import type { WorkList } from './work-list.ts';
import { readWorkList, runningCount } from './work-list.ts';

function createWorkList(session: SessionData): () => WorkList {
  const counted = createCountedSessions(session);
  const countSubagents = createCountSubagents();
  createEffect(() => {
    // After a resume, opencode loads only the subagents that the current session started and those that run.
    for (const { sessionID } of counted().slice(1)) {
      session.loadSubagent(sessionID);
    }
  });
  // The messages change many times while a reply runs. An equal list draws nothing again.
  return createMemo(() => readWorkList(session, countSubagents(session, counted())), undefined, {
    equals: isDeepStrictEqual,
  });
}

// The running subagents, the background shells, and the ended subagents of the session.
export function agentsPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls each function inside the error boundary of the Sidebar plugin. Each of them makes its own list, so an
  // error in the list stays inside that boundary.
  return {
    id: 'agents',
    title: 'Agents & shells',
    render: (): JSX.Element => {
      const list = createWorkList(session);
      return (
        // Each session gets its own body, so its lists start closed.
        <Show when={session.sessionID()} keyed>
          <Body
            list={list()}
            onOpenSession={session.openSession}
            onOpenOutput={session.openOutput}
          />
        </Show>
      );
    },
    count: (): JSX.Element => {
      const list = createWorkList(session);
      return (
        <Show when={runningCount(list())}>
          {(running: () => number): JSX.Element => <>{`${running()} running`}</>}
        </Show>
      );
    },
    summary: (): JSX.Element => {
      const list = createWorkList(session);
      return <WorkTally list={list()} />;
    },
  };
}
