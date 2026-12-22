import { afterEach, beforeEach, vi } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import type { FakeJob, SessionFields } from './fake-host.ts';
import { fakeHost } from './fake-host.ts';
import { FIRST, SHELLS, SUBAGENTS } from './glyphs.ts';
import { callReply, subagentCall } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

export const WIDTH = 37;

// The time of the tests.
export const NOW = Date.UTC(2026, 0, 1);

// Each test starts at `NOW`. The time moves only when the test moves it.
export const fixClock = (): void => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
};

export type Tree = Readonly<Record<string, SessionFields>>;

// The fields of a subagent that started `seconds` before `NOW`. Its parent is the main session `ses_1`.
export const subagent = (
  title: string,
  agent: string,
  seconds: number,
  fields: Partial<SessionFields> = {},
): SessionFields => ({
  parentID: 'ses_1',
  title,
  agent,
  time: { created: NOW - seconds * 1000 - 100, busy: NOW - seconds * 1000 },
  ...fields,
});

// The fields of a subagent that ended `ago` seconds before `NOW`, after a run of `seconds`.
export const endedSubagent = (
  title: string,
  ago: number,
  {
    agent = 'explore',
    seconds = 10,
    ...fields
  }: Partial<SessionFields> & { readonly seconds?: number } = {},
): SessionFields =>
  subagent(title, agent, ago + seconds, {
    outcome: 'succeeded',
    time: {
      created: NOW - (ago + seconds) * 1000 - 100,
      busy: NOW - (ago + seconds) * 1000,
      idle: NOW - ago * 1000,
    },
    ...fields,
  });

// The message of a session that started the subagents.
export const starts = (...ids: ReadonlyArray<string>): SessionMessage =>
  callReply(`msg_${ids.join('_')}`, ...ids.map((id) => subagentCall(id)));

// The job of a background shell that started `seconds` before `NOW`. Its owner is the main session `ses_1`.
export const shell = (command: string, seconds: number, sessionID = 'ses_1'): FakeJob => ({
  kind: 'shell',
  sessionID,
  shellID: `sh_${command}`,
  command,
  time: { started: NOW - seconds * 1000 },
});

export const title = (right = ''): string =>
  `▼ Agents & shells:${right.padStart(WIDTH - 18)}`.trimEnd();

export const groupRow = (count: number): string =>
  `  ${SUBAGENTS}  subagents${String(count).padStart(WIDTH - 14)}`;

export const shellGroupRow = (count: number): string =>
  `  ${SHELLS}  shells${String(count).padStart(WIDTH - 11)}`;

// A row of a shell, or of a subagent on the first level.
export const workRow = (name: string, detail: string, glyph = FIRST): string =>
  `  ${glyph}  ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`;

// The row that opens and closes the list of the ended subagents.
export const endedRow = (text: string, sign: '+' | '−' = '+'): string =>
  `  ${text.padEnd(WIDTH - 3)}${sign}`;

export const MORE = `${' '.repeat(WIDTH - 6)}↓ more`;
export const LESS = `${' '.repeat(WIDTH - 6)}↑ less`;
export const NOTHING = [title(), '', '  nothing running'];

type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

type Setup = Omit<FakeHostInput, 'tree' | 'statuses'> & {
  readonly tree?: () => Tree;
  // The sessions that opencode works in. The default is each session of `tree`.
  readonly running?: () => ReadonlyArray<string>;
  readonly sessionID?: () => string;
  readonly terminal?: { readonly width: number; readonly height: number };
};

// Draws the Sidebar for the session `ses_1` and gives the rows of `Agents & shells`.
export async function openAgents({
  tree = () => ({}),
  running = () => Object.keys(tree()),
  sessionID,
  terminal,
  ...rest
}: Setup = {}): Promise<
  Screen &
    Pick<
      ReturnType<typeof fakeHost>,
      'opened' | 'dialogs' | 'toasts' | 'stageRevert' | 'completeRevert'
    >
> {
  const fake = fakeHost({
    ...rest,
    tree,
    statuses: () => Object.fromEntries(running().map((id) => [id, 'running'])),
  });
  const sidebar = await openSidebar(fake, fakeGit().git, {
    width: WIDTH,
    ...(sessionID && { sessionID }),
    ...(terminal && { terminal }),
  });
  return {
    ...onlyPlugin(sidebar, 'Agents & shells'),
    opened: fake.opened,
    dialogs: fake.dialogs,
    toasts: fake.toasts,
    stageRevert: fake.stageRevert,
    completeRevert: fake.completeRevert,
  };
}
