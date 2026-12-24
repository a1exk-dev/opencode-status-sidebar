// PROTOTYPE. Drives a real opencode with a fake model and saves captures of the terminal.
// node demo.mjs <tarball> <work folder> <name> [opencode theme] [columns] [rows]
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { ending, turns } from './session.mjs';

const [tarball, work, name, theme = '', cols = '132', rows = '62'] = process.argv.slice(2);
const root = join(work, name), home = join(root, 'home'), proj = join(home, 'projects/web-shop');
rmSync(root, { recursive: true, force: true });
const put = (path, text) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };

// ---- The fake model
const taken = turns.map(() => 0);
let next = 0, tokens = 11_000, before = 0;
const send = async (res, { text = '', calls = [], tg = 60, hold = false }, input) => {
  const chunk = (delta, more = {}) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', choices: [{ index: 0, delta, finish_reason: null }], ...more })}\n\n`);
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  await sleep(350 + (tg % 7) * 40);
  const words = text.split(/(?<= )/);
  const started = Date.now();
  chunk({ role: 'assistant', content: words[0] });
  for (const word of words.slice(1)) { await sleep(45); chunk({ content: word }); }
  if (hold) return; // The turn stays open, so the capture shows work in progress.
  await sleep(250);
  calls.forEach((call, index) => {
    const [[fn, args]] = Object.entries(call);
    chunk({ tool_calls: [{ index, id: `call_${Math.random().toString(36).slice(2)}`, type: 'function', function: { name: fn, arguments: JSON.stringify(args) } }] });
  });
  const output = Math.round(((Date.now() - started) / 1000) * tg);
  res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', choices: [{ index: 0, delta: {}, finish_reason: calls.length ? 'tool_calls' : 'stop' }],
    usage: { prompt_tokens: input.all, completion_tokens: output, total_tokens: input.all + output, prompt_tokens_details: { cached_tokens: input.cached } } })}\n\n`);
  res.end('data: [DONE]\n\n');
};
const model = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d)).on('end', async () => {
    const { messages, tools } = JSON.parse(body);
    if (!tools?.length) return send(res, { text: 'Passkey sign-in' }, { all: 500, cached: 0 });
    const task = /Task: ([^"<\n\\]+)/.exec(JSON.stringify(messages.find((m) => m.role === 'user')))?.[1];
    if (task) {
      if (!ending.includes(task)) return send(res, { text: 'I read the files.', hold: true });
      return send(res, { text: 'Done.' }, { all: 9000, cached: 8000 });
    }
    before = tokens; tokens += 2400 + next * 260;
    // The results of the subagents also start a request. A turn with no more steps gets a short answer.
    const users = messages.filter((m) => m.role === 'user').map((m) => JSON.stringify(m.content));
    const turn = turns.findLastIndex(([prompt]) => users.some((u) => u.includes(prompt)));
    const step = turns[turn]?.[1][taken[turn]++];
    if (!step) return send(res, { text: 'The result of the subagent agrees with this.' }, { all: tokens, cached: before });
    next += 1;
    return send(res, step, { all: tokens, cached: before });
  });
}).listen(0, '127.0.0.1');
// An MCP server that asks for a sign-in.
const locked = http.createServer((_, res) => { res.writeHead(401, { 'www-authenticate': 'Bearer' }); res.end(); }).listen(0, '127.0.0.1');
await sleep(50);

// ---- The home folder and the project
const stub = (tools) => ({ type: 'local', command: [process.execPath, join(import.meta.dirname, 'mcp-stub.mjs'), tools] });
put(join(home, '.config/opencode/opencode.json'), JSON.stringify({
  model: 'demo/demo', experimental: { todo: true }, permissions: [{ action: '*', resource: '*', effect: 'allow' }],
  providers: { demo: { name: 'Demo', package: '@opencode/ai/providers/openai-compatible',
    settings: { baseURL: `http://127.0.0.1:${model.address().port}/v1`, apiKey: 'none' },
    models: { demo: { name: 'Demo Model', limit: { context: 200_000, output: 32_000 } } } } },
  mcp: { servers: {
    github: stub('search_issues,get_issue,get_file_contents,create_pull_request'),
    playwright: stub('browser_navigate,browser_click,browser_snapshot'),
    linear: stub('list_issues,get_issue'), context7: stub('resolve,get_docs'),
    grafana: { type: 'remote', url: `http://127.0.0.1:${locked.address().port}/mcp` },
  } },
  plugins: [`file:${tarball}`],
}));
put(join(home, '.config/opencode/cli.json'), JSON.stringify({ ...(theme && { theme: { name: theme.split(':')[0], mode: theme.split(':')[1] ?? 'dark' } }), plugins: [] }));
const skill = (folder, id) => put(join(folder, id, 'SKILL.md'), `---\nname: ${id}\ndescription: Use this skill for ${id}.\n---\nText.\n`);
for (const id of ['test-first', 'security-review', 'changelog', 'commit', 'pdf']) skill(join(home, '.agents/skills'), id);
for (const id of ['database-migrations', 'api-design', 'release']) skill(join(proj, '.opencode/skills'), id);
put(join(home, 'bin/bun'), '#!/bin/sh\necho "42 pass"\necho "0 fail"\nexec sleep 600\n'); chmodSync(join(home, 'bin/bun'), 0o755);
put(join(proj, 'src/auth/sign-in.ts'), 'export const signIn = () => fetch("/api/sign-in");\n');
put(join(proj, 'src/auth/sign-in-form.tsx'), 'export function SignInForm() {\n  return (\n    <form onSubmit={signIn}>\n      <input name="email" />\n      <input name="password" type="password" />\n      <button type="submit">Sign in</button>\n    </form>\n  );\n}\n');
const git = (...a) => execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: proj, env: { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: '1' }, stdio: 'pipe' });
git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-qm', 'feat: start');
git('init', '-q', '--bare', join(root, 'remote.git')); git('remote', 'add', 'origin', join(root, 'remote.git'));
git('checkout', '-qb', 'feat/passkeys'); git('push', '-qu', 'origin', 'feat/passkeys');
for (const f of ['table', 'endpoints']) { put(join(proj, `src/passkeys/${f}.ts`), `export const ${f} = 1;\n`); git('add', '.'); git('commit', '-qm', `feat: add the ${f}`); }
put(join(proj, 'src/passkeys/table.ts'), 'export const table = 2;\n'); put(join(proj, 'src/passkeys/button.ts'), 'export const button = 1;\n');

// ---- The terminal
const tm = (...a) => execFileSync('tmux', ['-L', `readme-${name}`, ...a], { encoding: 'utf8' });
const screen = () => tm('capture-pane', '-p', '-t', 'x').split('\n');
const save = (shot) => writeFileSync(join(root, `${shot}.ansi`), tm('capture-pane', '-e', '-p', '-N', '-t', 'x'));
const type = (t) => tm('send-keys', '-t', 'x', '-l', t);
const key = async (k, ms = 250) => { tm('send-keys', '-t', 'x', k); await sleep(ms); };
const until = async (test, what, ms = 25_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) if (test()) return;
  throw new Error(`No ${what}:\n${screen().join('\n')}`);
};
const click = async (text) => {
  const y = screen().findIndex((l) => l.includes(text)); const x = screen()[y]?.indexOf(text) + 2;
  if (y < 0) throw new Error(`No ${text}`);
  type(`\x1b[<0;${x};${y + 1}M`); await sleep(40); type(`\x1b[<0;${x};${y + 1}m`); await sleep(350);
  type(`\x1b[<35;4;4M`); await sleep(150);
};
try {
  tm('-f', '/dev/null', 'new-session', '-d', '-s', 'x', '-x', cols, '-y', rows, '-c', proj,
    `env -i PATH=${join(home, 'bin')}:/usr/bin:/bin TERM=xterm-256color COLORTERM=truecolor LANG=C.UTF-8 HOME=${home} opencode --standalone 2>${root}/err; sleep 60`);
  await until(() => screen().some((l) => l.includes('Demo Model')), 'home screen'); await sleep(1500);
  let done = 0;
  for (const [prompt, own] of turns) {
    type(prompt); await sleep(150); await key('Enter', 0);
    done += own.length;
    const last = own.at(-1);
    const shown = last.text?.split(/[`.]/)[0].slice(0, 30) ?? last.shown;
    await until(() => next >= done, `step ${done}`);
    await until(() => screen().join(' ').includes(shown), shown);
    await sleep(700);
  }
  await sleep(2500);
  await until(() => !/ started /.test(screen().slice(0, 8).join('\n')), 'end of the toasts'); await sleep(2300);
  await until(() => !/ started /.test(screen().slice(0, 8).join('\n')), 'end of the toasts');
  save('expanded');
  for (const t of ['Context:', 'Speed:', 'Todo:', 'Skills:', 'MCP:', 'Agents & shells:']) { await click(t); save(`fold-${t[0]}`); }
  save('folded');
  for (const t of ['Context:', 'Todo:', 'Agents & shells:']) await click(t);
  save('mixed');
  type('/status-sidebar'); await sleep(700); await key('Enter', 700); save('settings-top');
  await key('Enter', 400); await key('Down'); await key('Down'); save('settings-plugins');
} finally {
  try { tm('kill-server'); } catch { /* it did not start */ }
  model.closeAllConnections(); model.close(); locked.close();
}
