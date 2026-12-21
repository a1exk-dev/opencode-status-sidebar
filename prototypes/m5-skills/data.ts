// PROTOTYPE. Fake skills. The real fields come from the `skill` tool calls, `skills[]` of user messages, and `data.location.skill.list`.
export type State = 'used' | 'loading' | 'failed';
export type Skill = {
  readonly name: string;
  readonly source: string;
  // An estimate of the tokens: the length of `content` divided by 4.
  readonly tokens: number;
  // The agents that used the skill, 1 entry for each use. `main` is the open session.
  readonly by: ReadonlyArray<string>;
  readonly state: State;
  // False after a compaction removed the skill text from the model context.
  readonly live: boolean;
  readonly about: string;
};
const make = (name: string, source: string, tokens: number, by: ReadonlyArray<string>, about: string): Skill => ({ name, source, tokens, by, state: 'used', live: true, about });
// In the sequence of the first use.
const FIVE = [
  make('human-communication', 'project', 5200, ['main'], 'Rules for each text that a human reads.'),
  make('tdd', 'user', 1900, ['main', 'main', 'main'], 'Test-driven development in small steps.'),
  make('git-commit', 'project', 3400, ['main', 'main'], 'Stages the files of a task and writes the commit message.'),
  make('opencode', 'built-in', 8100, ['main'], 'Help for the settings and the Plugins of opencode.'),
  make('linear:triage', 'linear', 700, ['main'], 'Sorts the new issues of a team.'),
];
const SUB = [
  make('research', 'project', 1100, ['explore'], 'Finds facts in primary sources and writes them to a file.'),
  make('codebase-design', 'project', 2300, ['main', 'review'], 'Words for the design of deep modules.'),
  make('code-review', 'user', 2800, ['review', 'review'], 'Reviews the changes on 2 axes.'),
];
const REST = [
  'agent-instructions', 'browser', 'common-changelog', 'domain-modeling', 'grilling', 'implement-spec', 'improve-codebase-architecture',
  'pr', 'prototype', 'report', 'semver', 'to-spec', 'to-tickets', 'triage', 'wayfinder', 'wtf',
].map((name, index) => make(name, ['project', 'user', 'built-in'][index % 3]!, 900 + index * 310, [], `The description of ${name}.`));

export type List = { readonly used: ReadonlyArray<Skill>; readonly available: ReadonlyArray<Skill> };
const of = (used: ReadonlyArray<Skill>): List => ({ used, available: [...FIVE, ...SUB, ...REST].filter((skill) => !used.some((own) => own.name === skill.name)) });
const LISTS: ReadonlyArray<{ readonly name: string; readonly list: (now: number) => List }> = [
  { name: '5 skills', list: () => of(FIVE) },
  { name: 'with 2 subagents', list: () => of([...FIVE, ...SUB]) },
  { name: 'all 6 sources', list: () => of([
    ...FIVE,
    make('deploy', 'config', 1200, ['main'], 'A skill from a folder in the `skills` setting.'),
    make('house-style', 'url', 1500, ['main'], 'A skill from a URL in the `skills` setting.'),
  ]) },
  { name: 'live, in a loop', list: (now) => {
    const step = Math.floor(now / 1000) % 18;
    const all = [...FIVE, ...SUB];
    return of(all.slice(0, Math.floor(step / 2) + 1).map((skill, index) => (index * 2 === step ? { ...skill, state: 'loading' } : skill)));
  } },
  { name: 'after a compaction', list: () => of([...FIVE, ...SUB].map((skill, index) => ({ ...skill, live: index > 3 }))) },
  { name: '1 load failed', list: () => of(FIVE.map((skill, index) => (index === 3 ? { ...skill, state: 'failed', tokens: 0 } : skill))) },
  { name: '1 skill', list: () => of(FIVE.slice(0, 1)) },
  { name: '16 skills', list: () => of([...FIVE, ...SUB, ...REST.slice(0, 8).map((skill) => ({ ...skill, by: ['main'] }))]) },
  { name: 'long names', list: () => of(FIVE.map((skill) => ({ ...skill, name: `${skill.name}-for-the-old-command-line-tool` }))) },
  { name: 'no skill used', list: () => of([]) },
];
export const NAMES = LISTS.map((item) => item.name);
export const list = (index: number, now: number): List => LISTS[index]!.list(now);
