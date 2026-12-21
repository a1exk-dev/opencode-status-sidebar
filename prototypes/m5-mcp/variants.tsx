// PROTOTYPE. 5 variants of the MCP Sidebar plugin.
import { createSignal, For, Show } from 'solid-js';
import type { Server } from './data.ts';
import { Below, type Body, BODY, CAP, click, count, cut, Item, type Look, mark, More, moving, type Part, Opener, plural, problemsFirst, Row, tally, tone, type Variant, WORDS } from './kit.tsx';

const off = (server: Server): boolean => server.state === 'disabled';
const problem = (server: Server): boolean => server.state === 'failed' || server.state === 'needs_auth';

// 1 row for each server: the mark of the state, the name, the source, and the tool count.
export const A: Variant = {
  name: 'claude-tui',
  expanded: count,
  folded: tally,
  body: (props) => {
    const [picked, setPicked] = createSignal('');
    const [shown, setShown] = createSignal(false);
    const split = () => props.look.disabled === 'behind 1 row';
    const main = () => (split() ? props.servers.filter((server) => !off(server)) : props.servers);
    const rest = () => (split() ? props.servers.filter(off) : []);
    const Line = (own: { server: Server }) => (
      <box width="100%" onMouseDown={click(() => setPicked(picked() === own.server.name ? '' : own.server.name))}>
        <Item theme={props.theme} server={own.server} look={props.look} />
        <Show when={own.server.error && (props.look.errors === '1 row' || props.look.errors === 'full text' || (props.look.errors === 'on a click' && picked() === own.server.name))}>
          <Below theme={props.theme} text={own.server.error!} full={props.look.errors !== '1 row'} />
        </Show>
      </box>
    );
    return (
      <>
        <For each={props.open ? main() : main().slice(0, CAP)}>{(server) => <Line server={server} />}</For>
        <Show when={main().length > CAP}><More theme={props.theme} open={props.open} toggle={props.toggle} /></Show>
        <Show when={rest().length > 0}>
          <Show when={main().length > 0}><text> </text></Show>
          <Opener theme={props.theme} text={`${rest().length} off`} open={shown()} toggle={() => setShown(!shown())} />
          <Show when={shown()}><For each={rest()}>{(server) => <Line server={server} />}</For></Show>
        </Show>
      </>
    );
  },
};

// Only the servers that need the user get rows. The connected servers share a few rows of names.
export const B: Variant = {
  name: 'problems first',
  expanded: count,
  folded: (input) => {
    const bad = tally(input, ['failed', 'needs_auth', 'pending']);
    return bad.length ? bad : tally(input, ['connected', 'disabled']);
  },
  body: (props) => {
    const [shown, setShown] = createSignal(false);
    const bad = () => problemsFirst(props.servers.filter((server) => problem(server) || server.state === 'pending'));
    const good = () => props.servers.filter((server) => server.state === 'connected');
    const rest = () => props.servers.filter(off);
    return (
      <>
        <For each={bad()}>
          {(server) => (
            <>
              <Item theme={props.theme} server={server} look={props.look} right={[{ text: WORDS[server.state], tone: tone(server) }]} />
              <Show when={server.error}><Below theme={props.theme} text={server.error!} full={true} /></Show>
            </>
          )}
        </For>
        <Show when={bad().length > 0 && good().length > 0}><text> </text></Show>
        <box flexDirection="row" flexWrap="wrap" columnGap={2} width="100%">
          <For each={good()}>
            {(server) => (
              <box flexDirection="row" flexShrink={0}>
                <text flexShrink={0} wrapMode="none" fg={props.theme.text.feedback[server.busy.length ? 'warning' : 'success'].base}>{mark(server, props.look).text}</text>
                <text flexShrink={0} wrapMode="none" fg={props.theme.text.base}>{cut(server.name, BODY - 3)}</text>
              </box>
            )}
          </For>
        </box>
        <Show when={rest().length > 0}>
          <Show when={good().length + bad().length > 0}><text> </text></Show>
          <Opener theme={props.theme} text={`${rest().length} off`} open={shown()} toggle={() => setShown(!shown())} />
          <Show when={shown()}><For each={rest()}>{(server) => <Item theme={props.theme} server={server} look={props.look} right={[]} />}</For></Show>
        </Show>
      </>
    );
  },
};

// The work of the servers in this session: the running tools, then the count of calls. The other servers are behind 1 row.
export const C: Variant = {
  name: 'calls of this session',
  expanded: count,
  folded: (input) => {
    const calls = input.servers.reduce((total, server) => total + server.calls, 0);
    return [...tally(input, ['failed', 'needs_auth', 'pending']), { text: calls ? `  ×${calls}` : '', tone: 'muted' }];
  },
  body: (props) => {
    const active = (server: Server) => server.busy.length > 0 || server.calls > 0 || problem(server) || server.state === 'pending';
    const main = () => props.servers.filter(active).toSorted((a, b) => Number(b.busy.length > 0) - Number(a.busy.length > 0) || Number(problem(b)) - Number(problem(a)) || b.calls - a.calls);
    const rest = () => props.servers.filter((server) => !active(server));
    return (
      <>
        <For each={main()} fallback={<Row theme={props.theme} left={[{ text: 'no calls yet', tone: 'muted' }]} />}>
          {(server) => (
            <>
              <Item theme={props.theme} server={server} look={props.look} right={[server.state === 'connected' ? { text: `×${server.calls + server.busy.length}`, tone: 'muted' } : { text: WORDS[server.state], tone: tone(server) }]} />
              <For each={server.busy}>{(tool) => <Below theme={props.theme} text={`└ ${tool}`} full={false} tone="warning" />}</For>
            </>
          )}
        </For>
        <Show when={rest().length > 0}>
          <text> </text>
          <Opener theme={props.theme} text={`${rest().length} not used`} open={props.open} toggle={props.toggle} />
          <Show when={props.open}><For each={rest()}>{(server) => <Item theme={props.theme} server={server} look={props.look} tone="muted" />}</For></Show>
        </Show>
      </>
    );
  },
};

// The look of the skills Sidebar plugin: the icon at the left is the source, and the state is a word. A click opens a card with an action.
const ICONS = { user: '\u{f0013}  ', project: '\u{f0256}  ' };
const ACTION = { failed: 'connect again', needs_auth: 'sign in', pending: '', connected: 'disconnect', disabled: 'connect' } as const;
export const D: Variant = {
  name: 'source icon and a card',
  expanded: count,
  folded: tally,
  body: (props: Body) => {
    const [picked, setPicked] = createSignal('');
    const right = (server: Server) => {
      if (server.busy.length) return [{ text: cut(server.busy.length > 1 ? `${server.busy.length} calls` : server.busy[0]!, 18), tone: 'warning' as const }];
      return server.state === 'connected' ? [{ text: plural(server.tools), tone: 'muted' as const }] : [{ text: WORDS[server.state], tone: tone(server) }];
    };
    return (
      <>
        <For each={props.open ? props.servers : props.servers.slice(0, CAP)}>
          {(server) => (
            <box width="100%" onMouseDown={click(() => setPicked(picked() === server.name ? '' : server.name))}>
              <Item theme={props.theme} server={server} look={props.look} right={right(server)}
                mark={server.busy.length ? moving(props.look) : { text: ICONS[server.source], tone: server.state === 'connected' ? 'success' : tone(server) }} />
              <Show when={picked() === server.name}>
                <Show when={server.error}><Below theme={props.theme} text={server.error!} full={true} /></Show>
                <Below theme={props.theme} text={`${server.source} config · ${server.calls} calls`} full={false} />
                <Show when={ACTION[server.state]}><Below theme={props.theme} text={`→ ${ACTION[server.state]}`} full={false} tone="accent" /></Show>
              </Show>
            </box>
          )}
        </For>
        <Show when={props.servers.length > CAP}><More theme={props.theme} open={props.open} toggle={props.toggle} /></Show>
      </>
    );
  },
};

// Second round: variant C, where a click on a server folds and opens its calls.
type CallRow = { readonly tool: string; readonly right: ReadonlyArray<Part>; readonly tone: 'muted' | 'warning' | 'error' };
function callRows(server: Server, look: Look): ReadonlyArray<CallRow> {
  const running = server.busy.map((tool): CallRow => ({ tool, right: [{ text: 'running', tone: 'warning' }], tone: 'warning' }));
  if (look.calls === 'only the running tools') return running;
  if (look.calls === '1 row for each call') return [...running, ...server.log.toReversed().map((call): CallRow => ({ tool: call.tool, right: call.failed ? [{ text: 'failed', tone: 'error' }] : [], tone: 'muted' }))];
  const names = [...new Set([...server.busy, ...server.log.map((call) => call.tool).toReversed()])];
  return names.map((tool): CallRow => {
    const ended = server.log.filter((call) => call.tool === tool);
    const failed = ended.filter((call) => call.failed).length;
    const live = server.busy.filter((name) => name === tool).length;
    const agents = [...new Set(ended.map((call) => call.by))];
    const only = !live && agents.length > 0 && !agents.includes('main') ? `@${agents[0]}  ` : '';
    return { tool, tone: live ? 'warning' : 'muted', right: [{ text: only, tone: 'muted' }, { text: failed ? `${failed} failed  ` : '', tone: 'error' }, { text: `×${ended.length + live}`, tone: 'muted' }] };
  });
}
export const C2: Variant = {
  name: 'calls that fold',
  expanded: count,
  folded: C.folded,
  body: (props) => {
    // A click wins over the start state, until the next click.
    const [clicked, setClicked] = createSignal<Record<string, boolean>>({});
    const [all, setAll] = createSignal(false);
    const active = (server: Server) => server.busy.length > 0 || server.calls > 0 || problem(server) || server.state === 'pending';
    const main = () => {
      const rank = (server: Server) => (problem(server) ? 0 : server.busy.length > 0 && props.look.sort.includes('running') ? 1 : 2);
      const own = props.servers.filter(active);
      if (props.look.sort === 'most calls first') return own.toSorted((a, b) => b.calls + b.busy.length - a.calls - a.busy.length);
      return own.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    };
    const rest = () => props.servers.filter((server) => !active(server));
    const isOpen = (server: Server) => clicked()[server.name] ?? (props.look.start === 'open' ? server.calls > 0 : props.look.start === 'open while a tool runs' && server.busy.length > 0);
    const content = (server: Server) => server.calls + server.busy.length > 0 || server.error !== undefined;
    const right = (server: Server): ReadonlyArray<Part> => [
      server.state === 'connected' ? { text: `×${server.calls + server.busy.length}`, tone: 'muted' } : { text: WORDS[server.state], tone: tone(server) },
      { text: props.look.signs === 'no sign' ? '' : content(server) ? (isOpen(server) ? '  −' : '  +') : '   ', tone: 'muted' },
    ];
    // A server object is new in each state, so the rows use the names as keys.
    const Server = (own: { name: string }) => {
      const server = () => props.servers.find((each) => each.name === own.name);
      const [more, setMore] = createSignal(false);
      const rows = () => (server() ? callRows(server()!, props.look) : []);
      return (
        <Show when={server()}>
          {(item) => (
            <>
              <box width="100%" onMouseDown={click(() => { if (content(item())) setClicked({ ...clicked(), [own.name]: !isOpen(item()) }); })}>
                <Item theme={props.theme} server={item()} look={props.look} right={right(item())} />
              </box>
              <Show when={isOpen(item())}>
                <Show when={item().error}><Below theme={props.theme} text={item().error!} full={true} /></Show>
                <box paddingLeft={3} width="100%">
                  <For each={more() ? rows() : rows().slice(0, CAP)}>
                    {(row) => <Row theme={props.theme} left={[{ text: cut(row.tool, BODY - 4 - row.right.reduce((sum, part) => sum + part.text.length, 0)), tone: row.tone }]} right={row.right} />}
                  </For>
                </box>
                <Show when={rows().length > CAP}><More theme={props.theme} open={more()} toggle={() => setMore(!more())} /></Show>
              </Show>
            </>
          )}
        </Show>
      );
    };
    const names = () => main().map((server) => server.name);
    return (
      <>
        <For each={all() ? names() : names().slice(0, CAP)} fallback={<Row theme={props.theme} left={[{ text: 'no calls yet', tone: 'muted' }]} />}>{(name) => <Server name={name} />}</For>
        <Show when={names().length > CAP}><More theme={props.theme} open={all()} toggle={() => setAll(!all())} /></Show>
        <Show when={rest().length > 0}>
          <text> </text>
          <Opener theme={props.theme} text={`${rest().length} not used`} open={props.open} toggle={props.toggle} />
          <Show when={props.open}><For each={rest()}>{(server) => <Item theme={props.theme} server={server} look={props.look} tone="muted" />}</For></Show>
        </Show>
      </>
    );
  },
};
