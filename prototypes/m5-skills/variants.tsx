// PROTOTYPE. 5 variants of the skills Sidebar plugin.
import { createSignal, For, Show } from 'solid-js';
import type { Skill } from './data.ts';
import { BODY, CAP, click, icon, Item, More, type Part, Row, short, sources, sum, tally, type Variant } from './kit.tsx';

const total = (skills: ReadonlyArray<Skill>): ReadonlyArray<Part> => [{ text: String(skills.length), tone: 'muted' }];

// A log of the used skills.
export const A: Variant = {
  name: 'claude-tui',
  expanded: ({ used }) => total(used),
  folded: tally,
  body: (props) => (
    <>
      <For each={props.open ? props.used : props.used.slice(0, CAP)}>{(skill) => <Item theme={props.theme} skill={skill} look={props.look} />}</For>
      <Show when={props.used.length > CAP}><More theme={props.theme} open={props.open} toggle={props.toggle} /></Show>
    </>
  ),
};

// 1 group for each agent. A skill that 2 agents used shows in the 2 groups.
export const B: Variant = {
  name: 'a group for each agent',
  expanded: ({ used }) => total(used),
  folded: tally,
  body: (props) => {
    const agents = () => ['main', ...new Set(props.used.flatMap((skill) => skill.by).filter((name) => name !== 'main'))]
      .filter((name) => props.used.some((skill) => skill.by.includes(name)));
    const own = (name: string) => props.used.filter((skill) => skill.by.includes(name)).map((skill) => ({ ...skill, by: skill.by.filter((each) => each === name) }));
    return (
      <>
        <For each={agents()}>
          {(name, index) => (
            <>
              <Show when={index() > 0}><text> </text></Show>
              <Row theme={props.theme} left={[{ text: name === 'main' ? 'this session' : `@${name}`, tone: 'muted' }]} right={[{ text: String(own(name).length), tone: 'faint' }]} />
              <box paddingLeft={2} width="100%">
                <For each={props.open ? own(name) : own(name).slice(0, CAP)}>
                  {(skill) => <Item theme={props.theme} skill={skill} look={{ ...props.look, subagents: 'mixed in' }} width={BODY - 2} />}
                </For>
              </box>
            </>
          )}
        </For>
        <Show when={agents().some((name) => own(name).length > CAP)}><More theme={props.theme} open={props.open} toggle={props.toggle} /></Show>
      </>
    );
  },
};

// The tokens that the skills take in the model context now. A skill that a compaction removed or that only a subagent used is faint.
const inContext = (skill: Skill): boolean => skill.live && skill.by.includes('main');
export const C: Variant = {
  name: 'cost in the context',
  expanded: ({ used }) => [{ text: short(sum(used.filter((skill) => inContext(skill)))), tone: 'muted' }],
  folded: (input) => [...tally(input), { text: `  ${short(sum(input.used.filter((skill) => inContext(skill))))}`, tone: 'muted' }],
  body: (props) => {
    const sorted = () => props.used.toSorted((a, b) => Number(inContext(b)) - Number(inContext(a)) || b.tokens - a.tokens);
    const top = () => Math.max(1, ...props.used.map((skill) => skill.tokens));
    const cells = (skill: Skill) => (inContext(skill) && skill.tokens ? Math.max(1, Math.round((8 * skill.tokens) / top())) : 0);
    return (
      <>
        <For each={props.open ? sorted() : sorted().slice(0, CAP)}>
          {(skill) => (
            <box flexDirection="row" width="100%">
              <box width={BODY - 16} flexShrink={0}><Item theme={props.theme} skill={skill} look={props.look} right="" tone={inContext(skill) ? 'base' : 'faint'} width={BODY - 16} /></box>
              <box width={16} flexShrink={0}>
                <Row theme={props.theme} left={[{ text: ` ${'━'.repeat(cells(skill))}`, tone: 'accent' }, { text: skill.by.includes('main') ? '─'.repeat(8 - cells(skill)) : '', tone: 'faint' }]}
                  right={[{ text: skill.state === 'failed' ? 'failed' : inContext(skill) ? short(skill.tokens) : skill.by.includes('main') ? 'gone' : `@${skill.by[0]}`, tone: skill.state === 'failed' ? 'error' : inContext(skill) ? 'muted' : 'faint' }]} />
              </box>
            </box>
          )}
        </For>
        <Show when={props.used.length > CAP}><More theme={props.theme} open={props.open} toggle={props.toggle} /></Show>
      </>
    );
  },
};

// The used skills, then the available skills behind 1 row. A click on a skill shows its description.
export const D: Variant = {
  name: 'used and available',
  expanded: ({ used, available }) => [{ text: `${used.length}/${used.length + available.length}`, tone: 'muted' }],
  folded: (input) => [...tally(input), { text: ` / ${input.used.length + input.available.length}`, tone: 'faint' }],
  body: (props) => {
    const [picked, setPicked] = createSignal('');
    const Line = (own: { skill: Skill; tone: 'base' | 'muted' }) => (
      <box width="100%" onMouseDown={click(() => setPicked(picked() === own.skill.name ? '' : own.skill.name))}>
        <Item theme={props.theme} skill={own.skill} look={own.tone === 'base' ? props.look : { ...props.look, subagents: 'mixed in' }} tone={own.tone} />
        <Show when={picked() === own.skill.name}>
          <box paddingLeft={3} width="100%"><text wrapMode="word" fg={props.theme.text.muted}>{own.skill.about}</text></box>
        </Show>
      </box>
    );
    return (
      <>
        <For each={props.used}>{(skill) => <Line skill={skill} tone="base" />}</For>
        <Show when={props.used.length > 0}><text> </text></Show>
        <box width="100%" onMouseDown={click(props.toggle)}>
          <Row theme={props.theme} left={[{ text: `${props.available.length} more available`, tone: 'muted' }]} right={[{ text: props.open ? '−' : '+', tone: 'muted' }]} />
        </box>
        <Show when={props.open}>
          <For each={props.available.toSorted((a, b) => a.name.localeCompare(b.name))}>{(skill) => <Line skill={skill} tone="muted" />}</For>
        </Show>
      </>
    );
  },
};

// Second round: variant D with an icon for each source. The used skills, then the available skills behind 1 row. A click on a skill shows its description.
export const D2: Variant = {
  name: 'an icon for each source',
  expanded: ({ used, available }) => [{ text: `${used.length}/${used.length + available.length}`, tone: 'muted' }],
  folded: (input) => (input.look.folded === '1 total' ? [...tally(input), { text: ` / ${input.used.length + input.available.length}`, tone: 'faint' }] : sources(input)),
  body: (props) => {
    const [all, setAll] = createSignal(false);
    const [picked, setPicked] = createSignal('');
    const Line = (own: { skill: Skill; tone: 'base' | 'muted' }) => (
      <box width="100%" onMouseDown={click(() => setPicked(picked() === own.skill.name ? '' : own.skill.name))}>
        <Item theme={props.theme} skill={own.skill} mark={icon(own.skill, props.look)} look={own.tone === 'base' ? props.look : { ...props.look, subagents: 'mixed in' }} tone={own.tone} />
        <Show when={picked() === own.skill.name}>
          <box paddingLeft={3} width="100%"><text wrapMode="word" fg={props.theme.text.muted}>{own.skill.about}</text></box>
        </Show>
      </box>
    );
    return (
      <>
        <For each={all() ? props.used : props.used.slice(0, CAP)} fallback={<Row theme={props.theme} left={[{ text: 'no skills used yet', tone: 'muted' }]} />}>
          {(skill) => <Line skill={skill} tone="base" />}
        </For>
        <Show when={props.used.length > CAP}><More theme={props.theme} open={all()} toggle={() => setAll(!all())} /></Show>
        <text> </text>
        <box width="100%" onMouseDown={click(props.toggle)}>
          <Row theme={props.theme} left={[{ text: `${props.available.length} more available`, tone: 'muted' }]} right={[{ text: props.open ? '−' : '+', tone: 'muted' }]} />
        </box>
        <Show when={props.open}>
          <For each={props.available.toSorted((a, b) => a.name.localeCompare(b.name))}>{(skill) => <Line skill={skill} tone="muted" />}</For>
        </Show>
      </>
    );
  },
};
