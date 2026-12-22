import type { Host } from './host.ts';
import type { OpencodeFolders } from './opencode-folders.ts';
import type { FoldersAnswer } from './rpc.ts';
import { StatusRpc } from './rpc.ts';
import type { ServerAnswers } from './server-answers.ts';
import { createServerAnswers } from './server-answers.ts';

// Each path is below an empty folder, so an empty text is not a folder.
const isFolder = (value: unknown): value is string => typeof value === 'string' && value !== '';

function readAnswer(answer: FoldersAnswer): OpencodeFolders | undefined {
  if (
    typeof answer !== 'object' ||
    answer === null ||
    !('home' in answer && 'config' in answer && 'cache' in answer)
  ) {
    return undefined;
  }
  const { home, config, cache } = answer;
  return isFolder(home) && isFolder(config) && isFolder(cache)
    ? { home, config, cache }
    : undefined;
}

// The folders of the opencode server, by the folder of the location.
export function createServerFolders({
  client,
  data,
}: {
  readonly client: Pick<Host['client'], 'rpc'>;
  readonly data: Pick<Host['data'], 'on'>;
}): ServerAnswers<OpencodeFolders> {
  const rpc = client.rpc(StatusRpc);
  return createServerAnswers({
    data,
    ask: (directory) => rpc.folders({}, { location: { directory } }),
    read: readAnswer,
  });
}
