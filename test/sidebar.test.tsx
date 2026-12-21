import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import type { Folded } from '../src/sidebar/rows.ts';
import { Sidebar } from '../src/sidebar/sidebar.tsx';
import { drawColors, drawFrame, theme } from './render.ts';

function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

type Draw = {
  readonly frame: () => Promise<Array<string>>;
  readonly click: (x: number, y: number) => Promise<void>;
  readonly destroy: () => void;
};

async function draw(
  plugins: ReadonlyArray<SidebarPlugin>,
  folded: () => Folded = () => ({}),
  onToggle: (id: string, next: boolean) => void = () => undefined,
): Promise<Draw> {
  const t = await testRender(
    (): JSX.Element => (
      <Sidebar
        plugins={plugins}
        folded={folded}
        onToggle={onToggle}
        theme={theme}
        provider={Pass}
      />
    ),
    { width: 30, height: 12 },
  );
  const frame = async (): Promise<Array<string>> => {
    // The first pass lays out the rows and gives each rule its width. The next pass draws the rules.
    await t.renderOnce();
    await t.renderOnce();
    return t
      .captureCharFrame()
      .trimEnd()
      .split('\n')
      .map((row) => row.trimEnd());
  };
  const click = async (x: number, y: number): Promise<void> => {
    await t.mockMouse.click(x, y);
  };
  return { frame, click, destroy: () => t.renderer.destroy() };
}

function body(text: string): () => JSX.Element {
  return function Body(): JSX.Element {
    return <text>{text}</text>;
  };
}

describe('Sidebar', () => {
  test('draws the blank rows around the body in the base text color of the opencode theme', async () => {
    const plugins: Array<SidebarPlugin> = [{ id: 'todo', title: 'Todo', render: body('task row') }];
    const { rows, fg } = await drawColors(
      (): JSX.Element => (
        <Sidebar
          plugins={plugins}
          folded={() => ({})}
          onToggle={() => undefined}
          theme={theme}
          provider={Pass}
        />
      ),
      { width: 30, height: 4 },
    );
    expect(rows.slice(0, 4)).toEqual(['▼ Todo:', '', '  task row', '']);
    expect([fg(1, 0), fg(3, 0)]).toEqual([theme.text.base, theme.text.base]);
  });

  test('draws nothing with no Sidebar plugin', async () => {
    const d = await draw([]);
    expect(await d.frame()).toEqual(['']);
    d.destroy();
  });

  test('draws the title rows with the fold marks, the count when expanded, and the summary when folded', async () => {
    const plugins: Array<SidebarPlugin> = [
      {
        id: 'todo',
        title: 'Todo',
        render: body('task row'),
        count: () => '2/5',
        summary: () => '3 left',
      },
      {
        id: 'mcp',
        title: 'MCP',
        render: body('server row'),
        count: () => '3',
        summary: () => '3 active',
      },
    ];
    const d = await draw(plugins, () => ({ mcp: true }));
    expect(await d.frame()).toEqual([
      '▼ Todo:                    2/5',
      '',
      '  task row',
      '',
      '──────────────────────────────',
      '▶\uFE0E MCP:                3 active',
    ]);
    d.destroy();
  });

  test('draws the error of a Sidebar plugin that throws, and the next Sidebar plugin still draws', async () => {
    const plugins: Array<SidebarPlugin> = [
      {
        id: 'broken',
        title: 'Broken',
        render: (): JSX.Element => {
          throw new Error('no data');
        },
      },
      { id: 'todo', title: 'Todo', render: body('task row') },
    ];
    const d = await draw(plugins);
    expect(await d.frame()).toEqual([
      '▼ Broken:',
      '',
      '  Error: no data',
      '',
      '──────────────────────────────',
      '▼ Todo:',
      '',
      '  task row',
    ]);
    d.destroy();
  });

  test('draws the error of a Sidebar plugin whose count throws, and the next Sidebar plugin still draws', async () => {
    const plugins: Array<SidebarPlugin> = [
      {
        id: 'broken',
        title: 'Broken',
        render: body('task row'),
        count: (): string => {
          throw new Error('no count');
        },
      },
      { id: 'todo', title: 'Todo', render: body('task row') },
    ];
    const d = await draw(plugins);
    expect(await d.frame()).toEqual([
      '▼ Broken:',
      '',
      '  Error: no count',
      '',
      '──────────────────────────────',
      '▼ Todo:',
      '',
      '  task row',
    ]);
    d.destroy();
  });

  test('draws a blank row after the body of the last expanded Sidebar plugin', async () => {
    const frame = await drawFrame(
      (): JSX.Element => (
        <box>
          <Sidebar
            plugins={[{ id: 'todo', title: 'Todo', render: body('task row') }]}
            folded={() => ({})}
            onToggle={() => undefined}
            theme={theme}
            provider={Pass}
          />
          <text>below</text>
        </box>
      ),
      { width: 30, height: 6 },
    );
    expect(
      frame
        .trimEnd()
        .split('\n')
        .map((row) => row.trimEnd()),
    ).toEqual(['▼ Todo:', '', '  task row', '', 'below']);
  });

  test('calls onToggle with the new fold state on a left click anywhere on the title row', async () => {
    const calls: Array<[string, boolean]> = [];
    const plugins: Array<SidebarPlugin> = [
      { id: 'todo', title: 'Todo', render: body('task row') },
      { id: 'mcp', title: 'MCP', render: body('server row'), defaultFolded: true },
    ];
    const d = await draw(
      plugins,
      () => ({}),
      (id, next) => calls.push([id, next]),
    );
    await d.frame();
    await d.click(0, 0);
    await d.click(25, 5);
    expect(calls).toEqual([
      ['todo', true],
      ['mcp', false],
    ]);
    d.destroy();
  });

  test('folds a Sidebar plugin when the folded signal changes', async () => {
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await draw([{ id: 'todo', title: 'Todo', render: body('task row') }], folded);
    expect(await d.frame()).toEqual(['▼ Todo:', '', '  task row']);
    setFolded({ todo: true });
    expect(await d.frame()).toEqual(['▶\uFE0E Todo:']);
    d.destroy();
  });
});
