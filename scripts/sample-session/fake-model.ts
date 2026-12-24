// A model that plays a session: an HTTP server on this machine with the chat API of an OpenAI-compatible provider.
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { text as readText } from 'node:stream/consumers';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Session, Step } from './session.ts';
import { urlOf } from './url-of.ts';

export interface FakeModel {
  // The base URL for the config of the provider in opencode.
  readonly url: string;
  // The number of full answers in a turn. The reply to the result of a subagent also counts.
  answeredSteps(turn: number): number;
  stop(): Promise<void>;
}

interface ChatRequest {
  readonly hasTools: boolean;
  // The text of each user message, from the oldest to the newest.
  readonly prompts: ReadonlyArray<string>;
}

interface Usage {
  readonly input: number;
  readonly cached: number;
}

const FIRST_WORD_MS = 400;
const WORD_MS = 45;
const LAST_WORD_MS = 250;
// opencode needs this time to end a turn. A result that comes sooner goes into the turn and starts no request of its own.
const TURN_END_MS = 700;

const START_TOKENS = 13_400;
const TOKENS_PER_REQUEST = 2400;
const MORE_TOKENS_PER_STEP = 260;

const TITLE_USAGE: Usage = { input: 500, cached: 0 };
const SUBAGENT_USAGE: Usage = { input: 9000, cached: 8000 };
const SHORT_ANSWER_SPEED = 60;

interface UserMessage {
  readonly content: string | ReadonlyArray<{ readonly text?: string }>;
}

// A message holds a text, or a list of parts of which some have a text.
function textOf({ content }: UserMessage): string {
  return typeof content === 'string' ? content : content.map(({ text }) => text ?? '').join('\n');
}

function parseRequest(body: string): ChatRequest {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The provider package of opencode writes this format.
  const { messages, tools } = JSON.parse(body) as {
    readonly messages?: ReadonlyArray<UserMessage & { readonly role: string }>;
    readonly tools?: ReadonlyArray<object>;
  };
  if (messages === undefined) {
    throw new Error('The request has no messages.');
  }
  return {
    hasTools: tools !== undefined && tools.length > 0,
    prompts: messages.flatMap((message) => (message.role === 'user' ? [textOf(message)] : [])),
  };
}

function writeEvent(response: ServerResponse, choice: object, usage?: object): void {
  const chunk = {
    id: 'sample',
    object: 'chat.completion.chunk',
    choices: [{ index: 0, ...choice }],
    ...(usage && { usage }),
  };
  response.write(`data: ${JSON.stringify(chunk)}\n\n`);
}

// Writes the text word by word, so that opencode measures a real speed.
async function writeWords(response: ServerResponse, text: string): Promise<void> {
  response.writeHead(200, { 'content-type': 'text/event-stream' });
  await sleep(FIRST_WORD_MS);
  for (const [index, word] of text.split(/(?<= )/).entries()) {
    if (index > 0) {
      await sleep(WORD_MS);
    }
    writeEvent(response, { delta: { role: 'assistant', content: word }, finish_reason: null });
  }
}

export async function startFakeModel(session: Session): Promise<FakeModel> {
  const answered = session.turns.map(() => 0);
  const turnEnds = session.turns.map(() => Promise.withResolvers<void>());
  let playedSteps = 0;
  let toolCalls = 0;
  let contextTokens = 0;

  async function answer(response: ServerResponse, step: Step, usage: Usage): Promise<void> {
    const calls = step.calls ?? [];
    await writeWords(response, step.text ?? '');
    const words = (step.text ?? '').split(' ').length;
    const seconds = (LAST_WORD_MS + (words - 1) * WORD_MS) / 1000;
    const output = Math.round(seconds * step.tokensPerSecond);
    for (const [index, { tool, input }] of calls.entries()) {
      toolCalls += 1;
      const call = {
        index,
        id: `call_${toolCalls}`,
        type: 'function',
        function: { name: tool, arguments: JSON.stringify(input) },
      };
      writeEvent(response, { delta: { tool_calls: [call] }, finish_reason: null });
    }
    // opencode measures the time from the first word or tool call to the end. Without this time, the speed changes in each run.
    await sleep(LAST_WORD_MS);
    writeEvent(
      response,
      { delta: {}, finish_reason: calls.length > 0 ? 'tool_calls' : 'stop' },
      {
        prompt_tokens: usage.input,
        completion_tokens: output,
        total_tokens: usage.input + output,
        prompt_tokens_details: { cached_tokens: usage.cached },
      },
    );
    response.end('data: [DONE]\n\n');
  }

  async function answerSubagent(response: ServerResponse, task: string): Promise<void> {
    const turn = session.turns.findIndex(({ endingSubagent }) => endingSubagent === task);
    if (turn === -1) {
      // The answer stays open, so opencode shows a subagent that runs.
      await writeWords(response, 'I read the files.');
      return;
    }
    await turnEnds[turn]?.promise;
    await sleep(TURN_END_MS);
    await answer(response, { text: 'Done.', tokensPerSecond: SHORT_ANSWER_SPEED }, SUBAGENT_USAGE);
  }

  async function answerSession(
    response: ServerResponse,
    prompts: ReadonlyArray<string>,
  ): Promise<void> {
    const turn = session.turns.findLastIndex(({ prompt }) =>
      prompts.some((text) => text.includes(prompt)),
    );
    const steps = session.turns[turn]?.steps ?? [];
    const step = steps[answered[turn] ?? 0];
    const cached = contextTokens;
    contextTokens =
      cached === 0
        ? START_TOKENS
        : cached + TOKENS_PER_REQUEST + playedSteps * MORE_TOKENS_PER_STEP;
    playedSteps += step === undefined ? 0 : 1;
    await answer(
      response,
      step ?? { text: session.resultReply, tokensPerSecond: SHORT_ANSWER_SPEED },
      { input: contextTokens, cached },
    );
    const count = (answered[turn] ?? 0) + 1;
    answered[turn] = count;
    if (count === steps.length) {
      turnEnds[turn]?.resolve();
    }
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { hasTools, prompts } = parseRequest(await readText(request));
    const task = /^Task: (.+)$/m.exec(prompts[0] ?? '')?.[1];
    if (!hasTools) {
      // opencode asks for the title of a session with no tools.
      const title: Step = { text: session.title, tokensPerSecond: SHORT_ANSWER_SPEED };
      await answer(response, title, TITLE_USAGE);
    } else if (task === undefined) {
      await answerSession(response, prompts);
    } else {
      await answerSubagent(response, task);
    }
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      // opencode shows this text on the screen. A connection that closed gets no answer.
      if (!response.headersSent) {
        response.writeHead(400);
      }
      response.end(String(error));
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  return {
    url: `${urlOf(server)}/v1`,
    answeredSteps: (turn) => answered[turn] ?? 0,
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}
