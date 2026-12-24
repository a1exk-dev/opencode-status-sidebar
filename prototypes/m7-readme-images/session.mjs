// PROTOTYPE. The sample session: what the user types, and what the fake model answers.
const todo = (done) => ({ todowrite: { todos: [
  'Read the current sign-in flow', 'Add the passkeys table', 'Write the register endpoint', 'Write the sign-in endpoint',
  'Add the passkey button to the form', 'Test the flow in the browser', 'Update the docs',
].map((content, i) => ({ content, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' })) } });
const mcp = (...calls) => ({ execute: { code: `await Promise.allSettled([${calls.map((c) => `tools.${c}({})`).join(', ')}]);\nreturn 'ok'` } });
const sub = (agent, description) => ({ subagent: { agent, description, prompt: `Task: ${description}` } });
const say = (text, tg, extra) => ({ text, tg, ...extra });

// Each entry is one prompt of the user and the steps of its turn. `tg` is the speed in tokens per second.
export const turns = [
  ['How does sign-in work today?', [{ calls: [{ read: { path: 'src/auth/sign-in.ts' } }, sub('explore', 'Map the auth flow')], tg: 52 }, say('The form posts an email and a password to `/api/sign-in`.', 58)]],
  ['Which library do we use for sessions?', [say('The shop signs its own cookie in `src/auth/session.ts`.', 63)]],
  ['Do we have an issue for passkeys?', [{ calls: [mcp('github.search_issues', 'github.get_issue')], tg: 55 }, say('Yes. The issue asks for passkeys next to the password.', 49)]],
  ['Which browsers must we support?', [say('The last 2 versions of each large browser. All of them have WebAuthn.', 61)]],
  ['Can users keep their password?', [say('Yes. A passkey is a second way to sign in.', 66)]],
  ['Plan the work.', [{ calls: [{ skill: { id: 'database-migrations' } }, sub('general', 'Compare WebAuthn libraries')], tg: 57 }, say('I have a plan with 7 steps.', 54)]],
  ['Start with the table.', [{ calls: [{ skill: { id: 'api-design' } }, { skill: { id: 'test-first' } }], tg: 60 }, say('The table `passkeys` is ready.', 68)]],
  ['Now the endpoints.', [{ calls: [{ skill: { id: 'security-review' } }, mcp('playwright.browser_navigate', 'playwright.browser_click')], tg: 64 }, say('The 2 endpoints are ready, and their tests pass.', 71)]],
  ['Add the passkey button to the sign-in form, and check the full flow.', [
    { text: 'I add the button first. 2 subagents review the endpoints at the same time.', calls: [
      todo(4), sub('general', 'Review the endpoints'), sub('explore', 'Find the form tests'), { shell: { command: 'bun test --watch', background: true } }], tg: 62 },
    { calls: [{ edit: { path: 'src/auth/sign-in-form.tsx',
      oldString: '      <button type="submit">Sign in</button>\n',
      newString: '      <button type="submit">Sign in</button>\n      <button type="button" onClick={signInWithPasskey}>\n        Sign in with a passkey\n      </button>\n' } },
      mcp('github.get_file_contents', 'playwright.browser_navigate', 'playwright.browser_snapshot')], tg: 59 },
    { text: 'The button is in the form. Now I check the full flow in the browser.', shown: 'The button is in the form', calls: [{ shell: { command: 'bun run test:browser' } }], tg: 60 },
  ]],
];
// These subagents end. The others run until the end of the demo.
export const ending = ['Map the auth flow', 'Compare WebAuthn libraries'];
