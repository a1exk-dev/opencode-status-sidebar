import type { FolderAnswers } from './folder-answers.ts';
import { createFolderAnswers } from './folder-answers.ts';
import type { Host } from './host.ts';
import { StatusRpc } from './rpc.ts';

// The members of the host that a request needs.
export type AnswersHost = {
  readonly client: Pick<Host['client'], 'rpc'>;
  readonly data: Pick<Host['data'], 'on'>;
};

// The events after which an answer can be different. The server part also starts late or again, and `plugin.updated` then
// comes after a failed call.
const CHANGE_EVENTS = ['config.updated', 'plugin.updated'] as const;

type Rpc = ReturnType<Host['client']['rpc']>;
type CallOptions = Parameters<Rpc[keyof Rpc]>[1];

// The answers of 1 RPC method of the server part, by folder. `ask` calls the RPC method with the options, which name the folder.
// `read` examines the answer, and gives undefined for an incorrect form.
export function createServerAnswers<Answer, Value>({
  client,
  data,
  ask,
  read,
}: AnswersHost & {
  readonly ask: (rpc: Rpc, options: CallOptions) => Promise<Answer>;
  readonly read: (answer: Answer) => Value | undefined;
}): FolderAnswers<Value> {
  const rpc = client.rpc(StatusRpc);
  return createFolderAnswers({
    data,
    changeEvents: CHANGE_EVENTS,
    ask: (directory) => ask(rpc, { location: { directory } }),
    read,
  });
}
