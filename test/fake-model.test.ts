import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, describe, expect, test } from 'vitest';
import { startFakeModel } from '../scripts/sample-session/fake-model.ts';
import type { FakeModel } from '../scripts/sample-session/fake-model.ts';
import type { Session } from '../scripts/sample-session/session.ts';

const session: Session = {
  title: 'A short session',
  resultReply: 'I have the result.',
  turns: [
    {
      prompt: 'Read the file.',
      steps: [
        { calls: [{ tool: 'read', input: { path: 'a.ts' } }], tokensPerSecond: 60 },
        { text: 'It is short.', tokensPerSecond: 60 },
      ],
      lastText: 'It is short.',
      endingSubagent: 'Map the files',
    },
    {
      prompt: 'Thanks.',
      steps: [{ text: 'Bye.', tokensPerSecond: 60 }],
      lastText: 'Bye.',
    },
  ],
};

const TOOLS = [{ type: 'function', function: { name: 'read' } }];

let model: FakeModel | undefined;

afterEach(async () => {
  await model?.stop();
  model = undefined;
});

// The request of an OpenAI-compatible provider, with only the user messages.
function ask(url: string, users: ReadonlyArray<unknown>, tools: ReadonlyArray<unknown> = TOOLS) {
  return fetch(`${url}/chat/completions`, {
    method: 'POST',
    body: JSON.stringify({
      model: 'demo',
      stream: true,
      messages: users.map((content) => ({ role: 'user', content })),
      tools,
    }),
  });
}

describe('startFakeModel', () => {
  test('answers a request with no tools with the title of the session', async () => {
    model = await startFakeModel(session);
    const body = await (await ask(model.url, ['Read the file.'], [])).text();
    expect(body).toContain('"content":"A "');
    expect(body).toContain('"content":"session"');
  });

  test('gives the steps of a turn in sequence', async () => {
    model = await startFakeModel(session);
    const first = await (await ask(model.url, ['Read the file.'])).text();
    expect(first).toContain(String.raw`"name":"read","arguments":"{\"path\":\"a.ts\"}"`);
    expect(first).toContain('"finish_reason":"tool_calls"');
    expect(model.answeredSteps(0)).toBe(1);

    const second = await (await ask(model.url, ['Read the file.'])).text();
    expect(second).toContain('"content":"short."');
    expect(second).toContain('"finish_reason":"stop"');
    expect(second.endsWith('data: [DONE]\n\n')).toBe(true);
    expect(model.answeredSteps(0)).toBe(2);
  });

  test('finds the turn of the last prompt, also in a message with text parts', async () => {
    model = await startFakeModel(session);
    const users = ['Read the file.', [{ type: 'text', text: 'Thanks.' }]];
    const body = await (await ask(model.url, users)).text();
    expect(body).toContain('"content":"Bye."');
  });

  test('ends a subagent only after its turn, and then answers its result', async () => {
    model = await startFakeModel(session);
    const { url } = model;
    let ended = false;
    const subagent = ask(url, ['Task: Map the files']).then(async (response) => {
      const body = await response.text();
      ended = true;
      return body;
    });
    await (await ask(url, ['Read the file.'])).text();
    expect(ended).toBe(false);
    await (await ask(url, ['Read the file.'])).text();
    expect(await subagent).toContain('"finish_reason":"stop"');

    const reply = await (await ask(url, ['Read the file.', 'The subagent ended.'])).text();
    expect(reply).toContain('"content":"result."');
    expect(model.answeredSteps(0)).toBe(3);
  });

  test('does not end the answer of a subagent that no turn ends', async () => {
    model = await startFakeModel(session);
    const response = await ask(model.url, ['Task: Review the code']);
    const body = response.text().catch(() => 'closed');
    const next = await Promise.race([body, sleep(1500, 'open')]);
    expect(next).toBe('open');
  });

  test('answers a body that is not a chat request with status 400', async () => {
    model = await startFakeModel(session);
    const response = await fetch(`${model.url}/chat/completions`, { method: 'POST', body: '[]' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('messages');
  });
});
