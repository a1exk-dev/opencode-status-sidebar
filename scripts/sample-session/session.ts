// The sample session about passkey sign-in: what the user types, and what the fake model answers.

export interface ToolCall {
  readonly tool: string;
  readonly input: object;
}

// One answer of the fake model. An answer with tool calls makes opencode run the tools and send the next request.
export interface Step {
  readonly text?: string;
  readonly calls?: ReadonlyArray<ToolCall>;
  readonly tokensPerSecond: number;
}

export interface Turn {
  readonly prompt: string;
  readonly steps: ReadonlyArray<Step>;
  // The text at the end of the turn, as opencode draws it on one row.
  readonly lastText: string;
  // The subagent of this turn that ends. Its result starts one more request, and the fake model answers with `resultReply`.
  readonly endingSubagent?: string;
}

export interface Session {
  readonly title: string;
  readonly turns: ReadonlyArray<Turn>;
  readonly resultReply: string;
}

const TASKS = [
  'Read the current sign-in flow',
  'Add the passkeys table',
  'Write the register endpoint',
  'Write the sign-in endpoint',
  'Add the passkey button to the form',
  'Test the flow in the browser',
  'Update the docs',
];

function todos(completed: number): ToolCall {
  const status = (index: number): string => {
    if (index === completed) {
      return 'in_progress';
    }
    return index < completed ? 'completed' : 'pending';
  };
  return {
    tool: 'todowrite',
    input: { todos: TASKS.map((content, index) => ({ content, status: status(index) })) },
  };
}

// opencode gives the MCP tools to the model as functions of the tool `execute`.
function mcp(...tools: ReadonlyArray<string>): ToolCall {
  const calls = tools.map((tool) => `tools.${tool}({})`).join(', ');
  return { tool: 'execute', input: { code: `await Promise.allSettled([${calls}]);\nreturn 'ok'` } };
}

function skill(id: string): ToolCall {
  return { tool: 'skill', input: { id } };
}

// The fake model finds the subagent of a request by the text after `Task: `.
function subagent(agent: 'explore' | 'general', description: string): ToolCall {
  return {
    tool: 'subagent',
    input: { agent, description, prompt: `Task: ${description}` },
  };
}

// The sample project has this line, and the last turn finds it to add a second button.
export const SUBMIT_BUTTON = '      <button type="submit">Sign in</button>\n';
const PASSKEY_BUTTON = `      <button type="button" onClick={signInWithPasskey}>
        Sign in with a passkey
      </button>
`;

// The sample project has the files, the commands, the skills, and the MCP servers that these turns name.
export const passkeySession: Session = {
  title: 'Passkey sign-in',
  resultReply: 'The result of the subagent agrees with this.',
  turns: [
    {
      prompt: 'How does sign-in work today?',
      steps: [
        {
          calls: [
            { tool: 'read', input: { path: 'src/auth/sign-in.ts' } },
            subagent('explore', 'Map the auth flow'),
          ],
          tokensPerSecond: 52,
        },
        {
          text: 'The form posts an email and a password to `/api/sign-in`.',
          tokensPerSecond: 58,
        },
      ],
      lastText: 'The form posts an email and a password to',
      endingSubagent: 'Map the auth flow',
    },
    {
      prompt: 'Which library do we use for sessions?',
      steps: [
        { text: 'The shop signs its own cookie in `src/auth/session.ts`.', tokensPerSecond: 63 },
      ],
      lastText: 'The shop signs its own cookie in',
    },
    {
      prompt: 'Do we have an issue for passkeys?',
      steps: [
        { calls: [mcp('github.search_issues', 'github.get_issue')], tokensPerSecond: 55 },
        { text: 'Yes. The issue asks for passkeys next to the password.', tokensPerSecond: 49 },
      ],
      lastText: 'The issue asks for passkeys next to the password.',
    },
    {
      prompt: 'Which browsers must we support?',
      steps: [
        {
          text: 'The last 2 versions of each large browser. All of them have WebAuthn.',
          tokensPerSecond: 61,
        },
      ],
      lastText: 'All of them have WebAuthn.',
    },
    {
      prompt: 'Can users keep their password?',
      steps: [{ text: 'Yes. A passkey is a second way to sign in.', tokensPerSecond: 66 }],
      lastText: 'A passkey is a second way to sign in.',
    },
    {
      prompt: 'Plan the work.',
      steps: [
        {
          calls: [skill('database-migrations'), subagent('general', 'Compare WebAuthn libraries')],
          tokensPerSecond: 57,
        },
        { text: 'I have a plan with 7 steps.', tokensPerSecond: 54 },
      ],
      lastText: 'I have a plan with 7 steps.',
      endingSubagent: 'Compare WebAuthn libraries',
    },
    {
      prompt: 'Start with the table.',
      steps: [
        { calls: [skill('api-design'), skill('test-first')], tokensPerSecond: 60 },
        { text: 'The table `passkeys` is ready.', tokensPerSecond: 68 },
      ],
      lastText: 'is ready.',
    },
    {
      prompt: 'Now the endpoints.',
      steps: [
        {
          calls: [
            skill('security-review'),
            mcp('playwright.browser_navigate', 'playwright.browser_click'),
          ],
          tokensPerSecond: 64,
        },
        { text: 'The 2 endpoints are ready, and their tests pass.', tokensPerSecond: 71 },
      ],
      lastText: 'The 2 endpoints are ready, and their tests pass.',
    },
    {
      prompt: 'Add the passkey button to the sign-in form, and check the full flow.',
      steps: [
        {
          text: 'I add the button first. 2 subagents review the endpoints at the same time.',
          calls: [
            todos(4),
            subagent('general', 'Review the endpoints'),
            subagent('explore', 'Find the form tests'),
            { tool: 'shell', input: { command: 'bun test --watch', background: true } },
          ],
          tokensPerSecond: 62,
        },
        {
          calls: [
            {
              tool: 'edit',
              input: {
                path: 'src/auth/sign-in-form.tsx',
                oldString: SUBMIT_BUTTON,
                newString: `${SUBMIT_BUTTON}${PASSKEY_BUTTON}`,
              },
            },
            mcp(
              'github.get_file_contents',
              'playwright.browser_navigate',
              'playwright.browser_snapshot',
            ),
          ],
          tokensPerSecond: 59,
        },
        {
          text: 'The button is in the form. Now I check the full flow in the browser.',
          calls: [{ tool: 'shell', input: { command: 'bun run test:browser' } }],
          tokensPerSecond: 60,
        },
      ],
      lastText: 'Now I check the full flow in the browser.',
    },
  ],
};
