import type { SessionMessage, ToolCall } from '../../host.ts';
import { TODO_TOOL } from '../../rpc.ts';

const STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const;

export type Status = (typeof STATUSES)[number];

// One item of the todo list. `name` is the text of the agent.
export type TodoItem = { readonly name: string; readonly status: Status };

// The todo list of the newest completed call in `messages`, which go from old to new. Each call replaces the full list, and
// an empty list is a cleared list. It is undefined when the messages have no completed call.
export function newestTodoList(
  messages: ReadonlyArray<SessionMessage>,
): ReadonlyArray<TodoItem> | undefined {
  for (const message of messages.toReversed()) {
    const calls = message.type === 'assistant' ? message.content.toReversed() : [];
    for (const part of calls) {
      const todos = part.type === 'tool' ? completedTodos(part) : undefined;
      if (todos !== undefined) {
        return todos.flatMap(todoItem);
      }
    }
  }
  return undefined;
}

// The raw items of a completed call.
function completedTodos({ name, state }: ToolCall): ReadonlyArray<unknown> | undefined {
  if (name !== TODO_TOOL || state.status !== 'completed') {
    return undefined;
  }
  const { todos } = state.input;
  return Array.isArray(todos) ? todos : undefined;
}

// Gives no item when the raw item has no text. An unknown status is `pending`.
function todoItem(raw: unknown): ReadonlyArray<TodoItem> {
  if (typeof raw !== 'object' || raw === null || !('content' in raw)) {
    return [];
  }
  const name = typeof raw.content === 'string' ? raw.content.trim() : '';
  if (name === '') {
    return [];
  }
  const given = 'status' in raw ? raw.status : undefined;
  return [{ name, status: STATUSES.find((status) => status === given) ?? 'pending' }];
}
