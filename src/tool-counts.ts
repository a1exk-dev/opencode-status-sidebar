import type { FolderAnswers } from './folder-answers.ts';
import { releaseAll } from './release-all.ts';
import type { ToolCountsAnswer } from './rpc.ts';
import type { AnswersHost } from './server-answers.ts';
import { createServerAnswers } from './server-answers.ts';

// The number of tools in each namespace of opencode. A namespace with no tool is absent.
export type ToolCounts = ReadonlyMap<string, number>;

// opencode adds the tools of a server a short time after the change of its state, and sends no event for the tools.
const TOOLS_DELAY_MS = 1000;

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

function readAnswer(answer: ToolCountsAnswer): ToolCounts | undefined {
  const counts: unknown =
    typeof answer === 'object' && answer !== null && 'counts' in answer ? answer.counts : undefined;
  if (typeof counts !== 'object' || counts === null || Array.isArray(counts)) {
    return undefined;
  }
  const result = new Map<string, number>();
  for (const [namespace, count] of Object.entries(counts)) {
    if (!isCount(count)) {
      return undefined;
    }
    result.set(namespace, count);
  }
  return result;
}

// The tool counts of the opencode server, by the folder of the location.
export function createToolCounts({ client, data }: AnswersHost): FolderAnswers<ToolCounts> {
  const answers = createServerAnswers({
    client,
    data,
    moreEvents: ['mcp.status.changed'],
    ask: (rpc, options) => rpc.toolCounts({}, options),
    read: readAnswer,
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopEvents = data.on('mcp.status.changed', () => {
    clearTimeout(timer);
    timer = setTimeout(answers.expire, TOOLS_DELAY_MS);
  });
  return {
    ...answers,
    stop: releaseAll([answers.stop, stopEvents, () => clearTimeout(timer)]),
  };
}
