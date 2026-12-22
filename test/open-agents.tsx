import { fakeGit } from './fake-git.ts';
import type { SessionFields } from './fake-host.ts';
import { fakeHost } from './fake-host.ts';
import { FIRST, SUBAGENTS } from './glyphs.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

export const WIDTH = 37;

// The time of the tests.
export const NOW = Date.UTC(2026, 0, 1);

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

export const title = (right = ''): string =>
  `▼ Agents & shells:${right.padStart(WIDTH - 18)}`.trimEnd();

export const groupRow = (count: number): string =>
  `  ${SUBAGENTS}  subagents${String(count).padStart(WIDTH - 14)}`;

// A row of a subagent on the first level.
export const agentRow = (name: string, detail: string, glyph = FIRST): string =>
  `  ${glyph}  ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`;

export const MORE = `${' '.repeat(WIDTH - 6)}↓ more`;
export const LESS = `${' '.repeat(WIDTH - 6)}↑ less`;
export const NOTHING = [title(), '', '  nothing running'];

type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

type Setup = Omit<FakeHostInput, 'tree' | 'statuses'> & {
  readonly tree?: () => Tree;
  // The sessions that opencode works in. The default is each session of `tree`.
  readonly running?: () => ReadonlyArray<string>;
  readonly sessionID?: () => string;
};

// Draws the Sidebar for the session `ses_1` and gives the rows of `Agents & shells`.
export async function openAgents({
  tree = () => ({}),
  running = () => Object.keys(tree()),
  sessionID,
  ...rest
}: Setup = {}): Promise<Screen & Pick<ReturnType<typeof fakeHost>, 'opened'>> {
  const fake = fakeHost({
    ...rest,
    tree,
    statuses: () => Object.fromEntries(running().map((id) => [id, 'running'])),
  });
  const sidebar = await openSidebar(fake, fakeGit().git, {
    width: WIDTH,
    ...(sessionID && { sessionID }),
  });
  return { ...onlyPlugin(sidebar, 'Agents & shells'), opened: fake.opened };
}
