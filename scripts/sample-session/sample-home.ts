// Makes the HOME folder for a sample session: the opencode config, the skills, and the project `~/projects/web-shop`.
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCommand } from '../run-command.ts';

export interface SampleHomeOptions {
  // A folder that does not exist yet. It gets the HOME folder and the remote git repo.
  readonly folder: string;
  // The entries for `plugins` in `opencode.json`.
  readonly plugins: ReadonlyArray<string>;
  readonly modelUrl: string;
  // The URL of the MCP server that asks for a sign-in.
  readonly signInUrl: string;
}

export interface SampleHome {
  readonly home: string;
  readonly project: string;
  // The full environment for opencode. It holds nothing from the environment of the user.
  readonly env: Readonly<Record<string, string>>;
}

export const MODEL_NAME = 'Demo Model';

const GIT_TIMEOUT_MS = 10_000;
const FAKE_MCP_SERVER = fileURLToPath(new URL('fake-mcp-server.ts', import.meta.url));

const USER_SKILLS = ['test-first', 'security-review', 'changelog', 'commit', 'pdf'];
const PROJECT_SKILLS = ['database-migrations', 'api-design', 'release'];

const SIGN_IN_FORM = `export function SignInForm() {
  return (
    <form onSubmit={signIn}>
      <input name="email" />
      <input name="password" type="password" />
      <button type="submit">Sign in</button>
    </form>
  );
}
`;

// The session starts `bun` 2 times. This command never ends in time, so opencode shows a shell that runs.
const FAKE_BUN = `#!/bin/sh
echo "42 pass"
echo "0 fail"
exec sleep 600
`;

const GIT_CONFIG = `[user]
	name = Demo
	email = demo@example.com
`;

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function writeSkills(folder: string, ids: ReadonlyArray<string>): void {
  for (const id of ids) {
    const text = `---\nname: ${id}\ndescription: Use this skill for ${id}.\n---\nText.\n`;
    write(join(folder, id, 'SKILL.md'), text);
  }
}

function fakeMcpServer(...tools: ReadonlyArray<string>) {
  return { type: 'local', command: [process.execPath, FAKE_MCP_SERVER, tools.join(',')] };
}

function writeConfig(home: string, options: SampleHomeOptions): void {
  const config = {
    model: 'demo/demo',
    experimental: { todo: true },
    permissions: [{ action: '*', resource: '*', effect: 'allow' }],
    providers: {
      demo: {
        name: 'Demo',
        package: '@opencode/ai/providers/openai-compatible',
        settings: { baseURL: options.modelUrl, apiKey: 'none' },
        models: { demo: { name: MODEL_NAME, limit: { context: 200_000, output: 32_000 } } },
      },
    },
    mcp: {
      servers: {
        github: fakeMcpServer(
          'search_issues',
          'get_issue',
          'get_file_contents',
          'create_pull_request',
        ),
        playwright: fakeMcpServer('browser_navigate', 'browser_click', 'browser_snapshot'),
        linear: fakeMcpServer('list_issues', 'get_issue'),
        context7: fakeMcpServer('resolve', 'get_docs'),
        grafana: { type: 'remote', url: options.signInUrl },
      },
    },
    plugins: options.plugins,
  };
  const folder = join(home, '.config/opencode');
  write(join(folder, 'opencode.json'), JSON.stringify(config));
  write(
    join(folder, 'cli.json'),
    JSON.stringify({ theme: { name: 'catppuccin', mode: 'dark' }, plugins: [] }),
  );
}

// The Header then shows 2 commits to push, 2 changed files, and 1 new file. The session changes the second file.
async function writeProject(
  project: string,
  remote: string,
  env: SampleHome['env'],
): Promise<void> {
  const git = (...args: ReadonlyArray<string>) =>
    runCommand('The setup of the sample project failed', ['git', ...args], {
      cwd: project,
      env,
      timeoutMs: GIT_TIMEOUT_MS,
    });
  const commit = async (message: string) => {
    await git('add', '.');
    await git('commit', '--quiet', '--message', message);
  };
  write(
    join(project, 'src/auth/sign-in.ts'),
    'export const signIn = () => fetch("/api/sign-in");\n',
  );
  write(join(project, 'src/auth/sign-in-form.tsx'), SIGN_IN_FORM);
  await git('init', '--quiet', '--initial-branch', 'feat/passkeys');
  await commit('feat: start');
  await git('init', '--quiet', '--bare', remote);
  await git('remote', 'add', 'origin', remote);
  await git('push', '--quiet', '--set-upstream', 'origin', 'feat/passkeys');
  for (const name of ['table', 'endpoints']) {
    write(join(project, `src/passkeys/${name}.ts`), `export const ${name} = 1;\n`);
    await commit(`feat: add the ${name}`);
  }
  write(join(project, 'src/passkeys/table.ts'), 'export const table = 2;\n');
  write(join(project, 'src/passkeys/button.ts'), 'export const button = 1;\n');
}

export async function createSampleHome(options: SampleHomeOptions): Promise<SampleHome> {
  const home = join(options.folder, 'home');
  const project = join(home, 'projects/web-shop');
  const bin = join(home, 'bin');
  const env = {
    HOME: home,
    XDG_CONFIG_HOME: join(home, '.config'),
    XDG_DATA_HOME: join(home, '.local/share'),
    XDG_STATE_HOME: join(home, '.local/state'),
    XDG_CACHE_HOME: join(home, '.cache'),
    PATH: [bin, process.env.PATH ?? ''].join(':'),
    LANG: 'C.UTF-8',
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    GIT_CONFIG_NOSYSTEM: '1',
    // An update changes the opencode of the user.
    OPENCODE_DISABLE_AUTOUPDATE: '1',
  };
  writeConfig(home, options);
  writeSkills(join(home, '.agents/skills'), USER_SKILLS);
  writeSkills(join(project, '.opencode/skills'), PROJECT_SKILLS);
  write(join(home, '.gitconfig'), GIT_CONFIG);
  write(join(bin, 'bun'), FAKE_BUN);
  chmodSync(join(bin, 'bun'), 0o755);
  await writeProject(project, join(options.folder, 'remote.git'), env);
  return { home, project, env };
}
