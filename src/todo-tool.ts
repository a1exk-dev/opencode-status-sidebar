import type { Host } from './host.ts';
import type { TodowriteAnswer } from './rpc.ts';
import { StatusRpc } from './rpc.ts';
import type { ServerAnswers } from './server-answers.ts';
import { createServerAnswers } from './server-answers.ts';

// `unknown` means that the server part did not answer yet, or that the call failed.
export type TodoToolState = 'on' | 'off' | 'unknown';

function readAnswer(answer: TodowriteAnswer): TodoToolState | undefined {
  const on =
    typeof answer === 'object' && answer !== null && 'on' in answer ? answer.on : undefined;
  if (typeof on !== 'boolean') {
    return undefined;
  }
  return on ? 'on' : 'off';
}

// The state of the `todowrite` tool of opencode, by folder.
export function createTodoTool({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'rpc'>;
  readonly data: Pick<Host['data'], 'on'>;
}): ServerAnswers<TodoToolState> {
  const rpc = client.rpc(StatusRpc);
  return createServerAnswers({
    data,
    ask: (directory) => rpc.todowrite({}, { location: { directory } }),
    read: readAnswer,
  });
}
