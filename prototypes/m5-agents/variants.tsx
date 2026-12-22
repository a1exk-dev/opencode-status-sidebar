// PROTOTYPE. 4 variants of the running rows. The group of the ended subagents is below each of them.
import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import type { Task } from './data.ts';
import { Below, type Body, CAP, Capped, cut, extra, Item, lead, mark, type Node, type Part, ROBOT, Row, running, TERMINAL, time, tree, type Variant } from './kit.tsx';

// A task object is new each second, so the rows use the ids as keys.
function Nodes(props: Body & { readonly nodes: ReadonlyArray<Node>; readonly cap?: number; readonly children: (node: () => Node) => JSX.Element }): JSX.Element {
  return (
    <Capped theme={props.theme} ids={props.nodes.map((node) => node.task.id)} cap={props.cap ?? CAP}>
      {(id) => <Show when={props.nodes.find((node) => node.task.id === id)}>{(node) => props.children(node)}</Show>}
    </Capped>
  );
}
const muted = (text: string): Part => ({ text, tone: 'muted' });

// 1 row for each task: the mark, the name, then the type and the time.
export const A: Variant = {
  name: 'claude-tui',
  rows: (props) => {
    const right = (task: Task) => ({ 'type · time': `${cut(task.agent, 10)} · ${time(task.ran)}`, time: time(task.ran), type: cut(task.agent, 14) })[props.look.detail];
    return (
      <Nodes {...props} nodes={tree(props.tasks, props.look)}>
        {(node) => <Item theme={props.theme} lead={[...lead(node(), props.look), mark(node().task, props.look)]} name={node().task.name} right={[muted(extra(node())), muted(right(node().task))]} run={() => props.go(node().task)} />}
      </Nodes>
    );
  },
};

// 2 rows for each task: the full width for the name, then the type and the newest tool call.
export const B: Variant = {
  name: '2 rows, with the current step',
  rows: (props) => (
    <Nodes {...props} nodes={tree(props.tasks, props.look)}>
      {(node) => (
        <Item theme={props.theme} lead={[...lead(node(), props.look), mark(node().task, props.look)]} name={node().task.name} right={[muted(extra(node())), muted(time(node().task.ran))]} run={() => props.go(node().task)}>
          <Below theme={props.theme} pad={3 + node().depth * 2} text={node().task.kind === 'shell' ? 'shell' : `${node().task.agent} · ${node().task.step ?? 'thinks'}`} />
        </Item>
      )}
    </Nodes>
  ),
};

// 2 groups with an icon: the subagents, then the shells. A shell of a subagent names its subagent type.
export const C: Variant = {
  name: 'a group for each kind',
  rows: (props) => {
    const of = (kind: Task['kind']) => tree(props.tasks.filter((task) => task.kind === kind), props.look);
    const Group = (own: { kind: Task['kind']; icon: string; title: string }) => (
      <Show when={of(own.kind).length > 0}>
        <Row theme={props.theme} left={[muted(`${own.icon}  ${own.title}`)]} right={[muted(String(running(props.tasks).filter((task) => task.kind === own.kind).length))]} />
        <Nodes {...props} nodes={of(own.kind)}>
          {(node) => {
            const by = () => props.tasks.find((task) => task.id === node().task.parent)?.agent;
            const word = () => (own.kind === 'subagent' ? `${cut(node().task.agent, 10)}  ` : by() ? `@${cut(by()!, 10)}  ` : '');
            return <Item theme={props.theme} lead={[...lead(node(), props.look), mark(node().task, props.look)]} name={node().task.name} right={[muted(extra(node())), muted(`${word()}${time(node().task.ran)}`)]} run={() => props.go(node().task)} />;
          }}
        </Nodes>
      </Show>
    );
    return (
      <>
        <Group kind="subagent" icon={ROBOT} title="subagents" />
        <Show when={of('subagent').length > 0 && of('shell').length > 0}><text> </text></Show>
        <Group kind="shell" icon={TERMINAL} title="shells" />
      </>
    );
  },
};

// A time line: the bar of each task starts where the task started, on 1 shared scale.
export const D: Variant = {
  name: 'time line',
  rows: (props) => {
    const nodes = () => tree(props.tasks, props.look);
    const longest = () => Math.max(1, ...nodes().map((node) => node.task.ran));
    const SPAN = 10;
    const fill = (task: Task) => Math.max(1, Math.round((task.ran / longest()) * SPAN));
    return (
      <Nodes {...props} nodes={nodes()}>
        {(node) => {
          const right = (): ReadonlyArray<Part> => [
            { text: '─'.repeat(SPAN - fill(node().task)), tone: 'faint' },
            { text: '━'.repeat(fill(node().task)), tone: node().task.kind === 'shell' ? 'accent' : 'warning' },
            muted(time(node().task.ran).padStart(8)),
          ];
          return <Item theme={props.theme} lead={[...lead(node(), props.look), mark(node().task, props.look)]} name={node().task.name} right={[muted(extra(node())), ...right()]} run={() => props.go(node().task)} />;
        }}
      </Nodes>
    );
  },
};
