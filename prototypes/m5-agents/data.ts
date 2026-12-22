// PROTOTYPE. Fake subagents and shells. Real sources: `data.session.*` with `parentID`, `agent`, `title`, `time.busy`,
// `outcome`; `data.shell.list` with `command` and `metadata.sessionID`; `data.job.list` tells which shell is in the background.
// An ended shell is never in the data.
export type State = 'running' | 'done' | 'failed' | 'stopped';
export type Task = {
  readonly id: string;
  readonly kind: 'subagent' | 'shell';
  readonly name: string;
  readonly agent: string;
  readonly parent?: string;
  readonly state: State;
  readonly foreground: boolean;
  // Seconds that the task ran, and seconds since it ended.
  readonly ran: number;
  readonly ago: number;
  readonly reason?: string;
  // The newest tool call of a subagent.
  readonly step?: string;
};
const sub = (id: string, name: string, agent: string, ran: number, more: Partial<Task> = {}): Task => ({ id, kind: 'subagent', name, agent, state: 'running', foreground: false, ran, ago: 0, ...more });
const sh = (id: string, name: string, ran: number, more: Partial<Task> = {}): Task => ({ id, kind: 'shell', name, agent: 'shell', state: 'running', foreground: false, ran, ago: 0, ...more });
const RUN = [
  sh('watch', 'bun test --watch', 303),
  sub('auth', 'Map the auth flow', 'explore', 75, { step: 'grep parseToken' }),
  sub('api', 'Review the API of the session store', 'general', 41, { step: 'read src/session/store.ts' }),
];
const NESTED = [
  RUN[0]!, RUN[1]!,
  sub('memory', 'Read the token cache', 'explore', 21, { parent: 'auth', step: 'read src/auth/cache.ts' }),
  sh('typecheck', 'bun run typecheck', 9, { parent: 'auth' }),
  sub('deep', 'Find the callers of refresh', 'general', 6, { parent: 'memory', step: 'glob **/*.ts' }),
  RUN[2]!,
];
const ENDED = [
  sub('e1', 'Compare the two parsers', 'general', 191, { state: 'done', ago: 60 }),
  sub('e2', 'Check the Windows paths', 'explore', 34, { state: 'failed', ago: 200, reason: 'Rate limit exceeded: retry after 60 seconds' }),
  sub('e3', 'Find the config loader', 'explore', 48, { state: 'done', ago: 420 }),
  sub('e4', 'Rewrite the README', 'general', 12, { state: 'stopped', ago: 900 }),
  sub('e5', 'List the open issues', 'general', 27, { state: 'done', ago: 1500 }),
];
const FRONT = sh('front', 'npm install', 8, { foreground: true });
const LISTS: ReadonlyArray<{ readonly name: string; readonly list: (now: number) => ReadonlyArray<Task> }> = [
  { name: 'running and ended', list: () => [...RUN, FRONT, ...ENDED] },
  { name: 'nested, 3 levels', list: () => [...NESTED, ...ENDED] },
  { name: 'live, in a loop', list: (now) => {
    const step = Math.floor(now / 1000) % 24;
    const live = (task: Task, from: number, to: number, end: State = 'done'): Task[] => (step < from ? [] : step < to ? [{ ...task, ran: step - from }] : task.kind === 'shell' ? [] : [{ ...task, ran: to - from, ago: step - to, state: end, reason: end === 'failed' ? 'Rate limit exceeded' : undefined }]);
    return [...live(RUN[0]!, 2, 20), ...live(RUN[1]!, 4, 16), ...live(NESTED[2]!, 6, 12), ...live(FRONT, 8, 11), ...live(RUN[2]!, 5, 14, 'failed')];
  } },
  { name: '9 at one time', list: () => [...NESTED, ...['Review the tests', 'Check the docs', 'Find dead code'].map((name, index) => sub(`x${index}`, name, 'general', 15 - index, { step: 'bash rg TODO' })), ...ENDED] },
  { name: '1 shell', list: () => RUN.slice(0, 1) },
  { name: 'only ended', list: () => ENDED },
  { name: '14 ended', list: () => [RUN[1]!, ...Array.from({ length: 14 }, (_, index) => ({ ...ENDED[index % 5]!, id: `m${index}`, ago: 60 + index * 170 }))] },
  { name: 'long names', list: () => [...NESTED, ...ENDED].map((task) => ({ ...task, name: `${task.name} and then write a full report`, agent: task.kind === 'shell' ? 'shell' : 'security-reviewer' })) },
  { name: 'nothing', list: () => [] },
];
export const NAMES = LISTS.map((item) => item.name);
// The running clocks move, except in the loop, which has its own clock.
const born = Date.now();
export const list = (index: number, now: number): ReadonlyArray<Task> => LISTS[index]!.list(now).map((task) => (index === 2 || task.state !== 'running' ? task : { ...task, ran: task.ran + Math.max(0, Math.floor((now - born) / 1000)) }));
