import type { FolderAnswers } from './folder-answers.ts';
import type { TodowriteAnswer } from './rpc.ts';
import type { AnswersHost } from './server-answers.ts';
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
export const createTodoTool = ({ client, data }: AnswersHost): FolderAnswers<TodoToolState> =>
  createServerAnswers({
    client,
    data,
    ask: (rpc, options) => rpc.todowrite({}, options),
    read: readAnswer,
  });
