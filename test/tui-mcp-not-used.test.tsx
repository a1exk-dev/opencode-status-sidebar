import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { ConfigEntry, McpServer, SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { CONNECTED, OFF } from './glyphs.ts';
import { heldBack } from './held-back.ts';
import { executed } from './mcp-calls.ts';
import {
  APP,
  NO_CALLS,
  notUsedRow,
  server,
  serverRow,
  servers,
  title,
  WIDTH,
} from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { HOME, stubOpencodeEnv } from './opencode-env.ts';
import { theme } from './render.ts';

type FakeHost = ReturnType<typeof fakeHost>;
type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

const draw = async (fake: FakeHost, sessionID?: () => string): Promise<Screen> =>
  onlyPlugin(
    await openSidebar(fake, fakeGit().git, {
      width: WIDTH,
      ...(sessionID && { sessionID }),
    }),
    'MCP',
  );

// A server that is not used. The text at its right goes to the right edge.
const otherRow = (glyph: string, name: string, detail = ''): string =>
  `  ${glyph}  ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`.trimEnd();

const drawServers = async (
  list: () => ReadonlyArray<McpServer>,
  messages: () => ReadonlyArray<SessionMessage> = () => [],
  rest: FakeHostInput = {},
): Promise<Screen> =>
  await draw(
    fakeHost({
      mcpServers: () => ({ [APP]: list() }),
      messages: () => ({ ses_1: messages() }),
      ...rest,
    }),
  );

describe('the servers that are not used', () => {
  test('open and close with a left click, from A to Z and with no row limit', async () => {
    const screen = await drawServers(
      () => [...servers('zulu', 'github', 'delta', 'alpha', 'echo'), server('beta', 'disabled')],
      () => [executed('msg_1', 'github.search')],
    );
    const closed = [title('5/6'), '', serverRow(CONNECTED, 'github', '×1'), ''];
    expect(await screen.frame()).toEqual([...closed, notUsedRow(5, '+')]);
    await screen.click(8, 4);
    expect(await screen.frame()).toEqual([
      ...closed,
      notUsedRow(5, '−'),
      otherRow(CONNECTED, 'alpha'),
      otherRow(OFF, 'beta', 'off'),
      otherRow(CONNECTED, 'delta'),
      otherRow(CONNECTED, 'echo'),
      otherRow(CONNECTED, 'zulu'),
    ]);
    const { muted, faint, feedback } = theme.text;
    expect([screen.fg(4, 2), screen.fg(4, 36)]).toEqual([muted, muted]);
    expect([screen.fg(5, 2), screen.fg(5, 5)]).toEqual([feedback.success.base, muted]);
    expect([screen.fg(6, 2), screen.fg(6, 5), screen.fg(6, 36)]).toEqual([faint, muted, faint]);
    const open = await screen.frame();
    await screen.click(8, 5);
    expect(await screen.frame()).toEqual(open);
    await screen.click(36, 4);
    expect(await screen.frame()).toEqual([...closed, notUsedRow(5, '+')]);
    screen.destroy();
  });

  test('show below the text for no call', async () => {
    const screen = await drawServers(() => servers('github'));
    expect(await screen.frame()).toEqual([title('1/1'), '', NO_CALLS, '', notUsedRow(1, '+')]);
    screen.destroy();
  });

  test('do not show when each server is used or has no result yet', async () => {
    const screen = await drawServers(
      () => [
        ...servers('github'),
        server('grafana', 'needs_auth'),
        server('postgres', 'failed'),
        server('context7', 'pending'),
      ],
      () => [executed('msg_1', 'github.search')],
    );
    const rows = await screen.frame();
    expect(rows).toHaveLength(6);
    expect(rows.join('\n')).not.toContain('not used');
    screen.destroy();
  });

  test('lose a server that the session starts to use, and the list stays open', async () => {
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([]);
    const screen = await drawServers(() => servers('github', 'linear'), messages);
    await screen.frame();
    await screen.click(8, 4);
    expect((await screen.frame()).slice(4)).toEqual([
      notUsedRow(2, '−'),
      otherRow(CONNECTED, 'github'),
      otherRow(CONNECTED, 'linear'),
    ]);
    setMessages([executed('msg_1', 'github.search')]);
    expect((await screen.frame()).slice(2)).toEqual([
      serverRow(CONNECTED, 'github', '×1'),
      '',
      notUsedRow(1, '−'),
      otherRow(CONNECTED, 'linear'),
    ]);
    screen.destroy();
  });

  test('are closed after a change of the session tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const screen = await draw(
      fakeHost({
        sessions: () => ({ ses_1: APP, ses_2: APP }),
        mcpServers: () => ({ [APP]: servers('github') }),
      }),
      sessionID,
    );
    await screen.frame();
    await screen.click(8, 4);
    expect((await screen.frame())[4]).toBe(notUsedRow(1, '−'));
    setSessionID('ses_2');
    expect((await screen.frame()).slice(4)).toEqual([notUsedRow(1, '+')]);
    setSessionID('ses_1');
    expect((await screen.frame()).slice(4)).toEqual([notUsedRow(1, '+')]);
    screen.destroy();
  });
});

// A config document with the servers.
const config = (path: string | undefined, ...names: ReadonlyArray<string>): ConfigEntry => ({
  ...(path !== undefined && { path }),
  info: { mcp: { servers: Object.fromEntries(names.map((name) => [name, {}])) } },
});

const USER_CONFIG = `${HOME}/.config/opencode/opencode.json`;
const PROJECT_CONFIG = `${APP}/opencode.json`;

// Draws the servers with their list open.
async function openList(
  names: ReadonlyArray<string>,
  rest: FakeHostInput,
  sessionID?: () => string,
): Promise<{ readonly screen: Screen; readonly fake: FakeHost }> {
  const fake = fakeHost({ mcpServers: () => ({ [APP]: servers(...names) }), ...rest });
  const screen = await draw(fake, sessionID);
  await screen.frame();
  await screen.click(8, 4);
  return { screen, fake };
}

const heldBackConfig = (): ReturnType<typeof heldBack<string, ReadonlyArray<ConfigEntry>>> =>
  heldBack<string, ReadonlyArray<ConfigEntry>>('The server does not answer.');

// The rows of the servers that are not used, below their row.
const others = async (screen: Screen): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).slice(5);

describe('the source of a server that is not used', () => {
  stubOpencodeEnv();

  test.each<[string, string | undefined, string]>([
    ['a file in the config folder', USER_CONFIG, 'user'],
    [
      'a file in a project folder of the config folder',
      `${HOME}/.config/opencode/project/prj_1/opencode.json`,
      'user',
    ],
    ['a file in the session folder', PROJECT_CONFIG, 'project'],
    ['a file in .opencode of the session folder', `${APP}/.opencode/opencode.json`, 'project'],
    ['a file in a parent folder', '/srv/opencode.jsonc', 'project'],
    ['a file in .opencode of a parent folder', '/srv/.opencode/opencode.json', 'project'],
    ['a file in a different folder', '/etc/opencode/opencode.json', 'config'],
    ['a file below the session folder', `${APP}/web/opencode.json`, 'config'],
    ['a folder whose name starts with the session folder', `${APP}-2/opencode.json`, 'config'],
    [
      'a folder whose name starts with the config folder',
      `${HOME}/.config/opencode-2/opencode.json`,
      'config',
    ],
    ['no path', undefined, ''],
  ])('is correct for %s', async (_case, path, text) => {
    const { screen } = await openList(['github'], {
      readConfig: () => Promise.resolve([config(path, 'github')]),
    });
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', text)]);
    screen.destroy();
  });

  test('comes from the config folder of the opencode server', async () => {
    const { screen } = await openList(['github', 'linear'], {
      readConfig: () =>
        Promise.resolve([config('/opt/oc/opencode.json', 'github'), config(USER_CONFIG, 'linear')]),
      askFolders: () => Promise.resolve({ home: '/root', config: '/opt/oc', cache: '/var/oc' }),
    });
    expect(await others(screen)).toEqual([
      otherRow(CONNECTED, 'github', 'user'),
      otherRow(CONNECTED, 'linear', 'config'),
    ]);
    screen.destroy();
  });

  test('comes from the last document with the server', async () => {
    const { screen } = await openList(['both', 'last', 'none', 'user'], {
      readConfig: () =>
        Promise.resolve([
          config(USER_CONFIG, 'both', 'user', 'last'),
          // opencode also gives its config folders and documents with no server.
          { path: `${APP}/.opencode` },
          { path: `${APP}/.opencode/opencode.json`, info: {} },
          config(PROJECT_CONFIG, 'both', 'last'),
          config(undefined, 'last'),
        ]),
    });
    expect(await others(screen)).toEqual([
      otherRow(CONNECTED, 'both', 'project'),
      otherRow(CONNECTED, 'last'),
      otherRow(CONNECTED, 'none'),
      otherRow(CONNECTED, 'user', 'user'),
    ]);
    screen.destroy();
  });

  test('is before `off` for a disabled server, with the colors of the 2 parts', async () => {
    const { screen } = await openList([], {
      mcpServers: () => ({ [APP]: [server('sentry', 'disabled'), server('slack', 'disabled')] }),
      readConfig: () => Promise.resolve([config(USER_CONFIG, 'sentry')]),
    });
    expect(await others(screen)).toEqual([
      otherRow(OFF, 'sentry', 'user · off'),
      otherRow(OFF, 'slack', 'off'),
    ]);
    const { muted, faint } = theme.text;
    expect([27, 32, 34, 36].map((column) => screen.fg(5, column))).toEqual([
      muted,
      muted,
      faint,
      faint,
    ]);
    screen.destroy();
  });

  test('arrives after the first draw, and changes after config.updated', async () => {
    const requests = heldBackConfig();
    const { screen, fake } = await openList(['github'], { readConfig: requests.send });
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github')]);
    requests.answer(0, () => [config(USER_CONFIG, 'github')]);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', 'user')]);
    fake.emit('config.updated', APP);
    await screen.frame();
    requests.answer(1, () => [config(PROJECT_CONFIG, 'github')]);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', 'project')]);
    expect(requests.inputs).toEqual([APP, APP]);
    screen.destroy();
  });

  test('is not known after a failed request, with no toast', async () => {
    const requests = heldBackConfig();
    const { screen, fake } = await openList(['github'], { readConfig: requests.send });
    requests.answer(0, () => [config(USER_CONFIG, 'github')]);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', 'user')]);
    fake.emit('config.updated', APP);
    await screen.frame();
    requests.fail(1);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github')]);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('comes from 1 request for each location', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const requests = heldBackConfig();
    const site = '/srv/site';
    const { screen } = await openList(
      ['github'],
      {
        sessions: () => ({ ses_1: APP, ses_2: site, ses_3: APP }),
        mcpServers: () => ({ [APP]: servers('github'), [site]: servers('github') }),
        readConfig: requests.send,
      },
      sessionID,
    );
    requests.answer(0, () => [config(PROJECT_CONFIG, 'github')]);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', 'project')]);
    setSessionID('ses_2');
    await screen.frame();
    requests.answer(1, () => [config(PROJECT_CONFIG, 'github')]);
    await screen.frame();
    await screen.click(8, 4);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', 'config')]);
    setSessionID('ses_3');
    await screen.frame();
    expect(requests.inputs).toEqual([APP, site]);
    screen.destroy();
  });

  test('shows no secret of the config', async () => {
    const { screen, fake } = await openList(['local', 'remote'], {
      readConfig: () =>
        Promise.resolve([
          {
            path: PROJECT_CONFIG,
            info: {
              mcp: {
                servers: {
                  local: { type: 'local', environment: { TOKEN: 'secret-1' } },
                  remote: { type: 'remote', headers: { Authorization: 'secret-2' } },
                },
              },
            },
          },
        ]),
    });
    const rows = await others(screen);
    expect(rows).toEqual([
      otherRow(CONNECTED, 'local', 'project'),
      otherRow(CONNECTED, 'remote', 'project'),
    ]);
    expect((await screen.frame()).join('\n')).not.toContain('secret');
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });
});
