import { isDeepStrictEqual } from 'node:util';
import type { MouseEvent } from '@opentui/core';
import { MouseButton } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createEffect, createMemo, createSignal, Show } from 'solid-js';
import type { SessionMessage } from '../../host.ts';
import { useParts } from '../../parts/context.ts';
import type { ItemMark } from '../../parts/mark.tsx';
import { MoreRow } from '../../parts/more-row.tsx';
import { Tally } from '../../parts/tally.tsx';
import type { SessionData } from '../../session-data.ts';
import { beforeRevert } from '../before-revert.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { CurrentItems } from './current-items.tsx';
import { OpenList } from './open-list.tsx';
import { Strip } from './strip.tsx';
import type { Status, TodoItem } from './todo-list.ts';
import { newestTodoList } from './todo-list.ts';

const NO_ITEMS: ReadonlyArray<TodoItem> = [];

// All messages that the Plugin knows, from old to new, also the reverted messages.
const knownMessages = (session: SessionData): ReadonlyArray<SessionMessage> => [
  ...session.olderMessages(),
  ...session.messages(),
];

// The current todo list. It is undefined when the messages have no list. A cleared list has no items. While the messages
// have no list, it loads older messages.
function createList(session: SessionData): () => ReadonlyArray<TodoItem> | undefined {
  const list = createMemo(
    () =>
      // The first reverted message can be in each of the 2 lists.
      newestTodoList(beforeRevert(knownMessages(session), session.revertedFrom())),
    undefined,
    // The messages change many times while a reply runs. The same list draws nothing again.
    { equals: isDeepStrictEqual },
  );
  createEffect(() => {
    if (list() === undefined && session.historyState() === 'partial') {
      session.loadOlderMessages();
    }
  });
  return list;
}

// The items of the current todo list. A session with no list and a cleared list have no items.
function createItems(session: SessionData): () => ReadonlyArray<TodoItem> {
  const list = createList(session);
  return () => list() ?? NO_ITEMS;
}

const countOf = (items: ReadonlyArray<TodoItem>, status: Status): number =>
  items.filter((item) => item.status === status).length;

// The mark of a status. The mark of an item in progress moves only while opencode works in the session.
const markOf = (session: SessionData, status: Status): ItemMark => {
  switch (status) {
    case 'completed':
      return 'done';
    case 'cancelled':
      return 'off';
    case 'pending':
      return 'waiting';
    case 'in_progress':
      return session.running() ? 'in-progress' : 'in-progress-still';
  }
};

// The sequence of the statuses in the folded title row.
const TALLY: ReadonlyArray<Status> = ['in_progress', 'completed', 'pending', 'cancelled'];

// The progress of the todo list of the agent, and the item in progress.
export function todoPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls each function inside the error boundary of the Sidebar plugin. Each of them makes its own items, so an
  // error in the items stays inside that boundary.
  return {
    id: 'todo',
    title: 'Todo',
    render: (): JSX.Element => {
      const list = createList(session);
      // A list that a revert hides tells that the tool was on. Thus the reverted messages also count here.
      const toolIsOff = (): boolean =>
        session.todoTool() === 'off' &&
        session.historyState() === 'complete' &&
        newestTodoList(knownMessages(session)) === undefined;
      return (
        // Each session gets its own body, so its list starts closed.
        <Show when={session.sessionID()} keyed>
          <Body
            items={list() ?? NO_ITEMS}
            markOf={(status) => markOf(session, status)}
            emptyText={toolIsOff() ? 'todowrite is off' : 'no tasks yet'}
          />
        </Show>
      );
    },
    count: (): JSX.Element => {
      const items = createItems(session);
      const total = (): number => items().length - countOf(items(), 'cancelled');
      return <Show when={items().length > 0}>{`${countOf(items(), 'completed')}/${total()}`}</Show>;
    },
    summary: (): JSX.Element => {
      const items = createItems(session);
      return (
        <Tally
          items={TALLY.map((status) => ({
            mark: markOf(session, status),
            count: countOf(items(), status),
          }))}
        />
      );
    },
  };
}

function Body(props: {
  readonly items: ReadonlyArray<TodoItem>;
  readonly markOf: (status: Status) => ItemMark;
  // The text of a body with no items.
  readonly emptyText: string;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  // The list starts closed. The Plugin does not store this state, and a new list from the agent does not change it.
  const [open, setOpen] = createSignal(false);
  return (
    <>
      {props.items.length > 0 ? (
        <box
          width="100%"
          onMouseDown={(event: MouseEvent): void => {
            if (event.button === MouseButton.LEFT) {
              setOpen(!open());
              // A second fast click at the same position selects a word of the body.
              renderer.clearSelection();
            }
          }}
        >
          <Strip statuses={props.items.map(({ status }) => status)} />
          <box width="100%" marginTop={1}>
            {open() ? (
              <OpenList items={props.items} markOf={props.markOf} />
            ) : (
              <CurrentItems items={props.items} markOf={props.markOf} />
            )}
          </box>
          <MoreRow open={open()} />
        </box>
      ) : (
        <text fg={parts.theme.text.muted}>{props.emptyText}</text>
      )}
    </>
  );
}
