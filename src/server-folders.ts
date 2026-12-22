import type { FolderAnswers } from './folder-answers.ts';
import { isText } from './is-text.ts';
import type { OpencodeFolders } from './opencode-folders.ts';
import type { FoldersAnswer } from './rpc.ts';
import type { AnswersHost } from './server-answers.ts';
import { createServerAnswers } from './server-answers.ts';

function readAnswer(answer: FoldersAnswer): OpencodeFolders | undefined {
  if (
    typeof answer !== 'object' ||
    answer === null ||
    !('home' in answer && 'config' in answer && 'cache' in answer)
  ) {
    return undefined;
  }
  // Each path is below an empty folder, so an empty text is not a folder.
  const { home, config, cache } = answer;
  return isText(home) && isText(config) && isText(cache) ? { home, config, cache } : undefined;
}

// The folders of the opencode server, by the folder of the location.
export const createServerFolders = ({
  client,
  data,
}: AnswersHost): FolderAnswers<OpencodeFolders> =>
  createServerAnswers({
    client,
    data,
    ask: (rpc, options) => rpc.folders({}, options),
    read: readAnswer,
  });
