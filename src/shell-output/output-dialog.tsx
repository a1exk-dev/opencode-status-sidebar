import { stripVTControlCharacters } from 'node:util';
import type { ScrollBoxRenderable, TextRenderable } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useTerminalDimensions } from '@opentui/solid';
import { createEffect, createSignal, Show } from 'solid-js';
import type { Host, ShellInput, ShellState } from '../host.ts';
import type { SidebarTheme } from '../theme.ts';
import type { KeptOutput } from './shell-output.ts';
import { createShellOutput } from './shell-output.ts';

const PADDING = 3;
const COMMAND_ROWS = 3;
const MIN_OUTPUT_ROWS = 3;

type KeymapCommand = NonNullable<
  ReturnType<Parameters<Host['keymap']['layer']>[0]>['commands']
>[number];

const STATES = { running: 'Running', timeout: 'Timed out', killed: 'Killed' } as const;

const PROBLEMS = {
  failed: 'Unable to read shell output. Retrying…',
  missing: 'Shell output is no longer available.',
} as const;

const stateText = ({ status, exit }: ShellState): string => {
  if (status !== 'exited') {
    return STATES[status];
  }
  return exit === undefined ? 'Exited' : `Exited · code ${exit}`;
};

const plainText = (output: string): string =>
  stripVTControlCharacters(output).replaceAll(/\r\n?/g, '\n');

// Puts the output into `view`. The start of the previous output goes away when the output has too much text. When the user reads
// an older part, the view then moves up by the rows that went away, so that the same rows stay on the screen.
function showOutput(view: TextRenderable, area: ScrollBoxRenderable, output: KeptOutput): void {
  const atEnd = area.scrollTop + area.viewport.height >= area.scrollHeight;
  if (!atEnd) {
    const before = view.virtualLineCount;
    view.content = plainText(output.known);
    area.scrollBy(view.virtualLineCount - before);
  }
  view.content = plainText(output.text);
}

// The command, the state, and the live output of a shell. The dialog only reads.
export function OutputDialog(props: {
  readonly host: {
    readonly client: Pick<Host['client'], 'shell'>;
    readonly keymap: Pick<Host['keymap'], 'layer'>;
  };
  readonly shell: ShellInput & { readonly command: string };
  readonly theme: SidebarTheme;
  readonly onClose: () => void;
}): JSX.Element {
  const size = useTerminalDimensions();
  const { id, location } = props.shell;
  const shell = createShellOutput(props.host.client.shell, { id, location });
  const height = (): number => Math.max(MIN_OUTPUT_ROWS, Math.floor(size().height * 0.6) - 6);
  const [area, setArea] = createSignal<ScrollBoxRenderable>();
  const [view, setView] = createSignal<TextRenderable>();
  createEffect(() => {
    const output = shell.output();
    const text = view();
    const box = area();
    if (output !== undefined && text !== undefined && box !== undefined) {
      showOutput(text, box, output);
    }
  });
  // The text in the place of the output.
  const note = (): string => {
    const output = shell.output();
    if (output === undefined) {
      return shell.problem() === 'missing' ? '' : 'Loading output…';
    }
    return plainText(output.text) === '' ? 'No captured output.' : '';
  };
  const scrollKey = (
    bind: string,
    title: string,
    scroll: (box: ScrollBoxRenderable) => void,
  ): KeymapCommand => ({
    bind,
    title,
    group: 'Shell',
    run: () => {
      const box = area();
      if (box !== undefined) {
        scroll(box);
      }
    },
  });
  props.host.keymap.layer(() => ({
    // Only this mode is active while a dialog is open.
    mode: 'modal',
    commands: [
      scrollKey('up', 'Scroll output up', (box) => {
        box.scrollBy(-1);
      }),
      scrollKey('down', 'Scroll output down', (box) => {
        box.scrollBy(1);
      }),
      scrollKey('pageup', 'Previous output page', (box) => {
        box.scrollBy(-height());
      }),
      scrollKey('pagedown', 'Next output page', (box) => {
        box.scrollBy(height());
      }),
      scrollKey('home', 'First loaded output', (box) => {
        box.scrollTo(0);
      }),
      scrollKey('end', 'Follow shell output', (box) => {
        box.scrollTo(Number.POSITIVE_INFINITY);
      }),
    ],
  }));
  return (
    <box paddingLeft={PADDING} paddingRight={PADDING} paddingBottom={1} gap={1}>
      <box flexDirection="row" gap={2}>
        <text flexGrow={1} fg={props.theme.text.base}>
          <b>Shell output</b>
        </text>
        <text flexShrink={0} fg={props.theme.text.muted}>
          {stateText(shell.state())}
        </text>
        <text
          flexShrink={0}
          fg={props.theme.text.muted}
          onMouseUp={() => {
            props.onClose();
          }}
        >
          esc
        </text>
      </box>
      <text fg={props.theme.text.muted} maxHeight={COMMAND_ROWS} wrapMode="word">
        {props.shell.command}
      </text>
      <Show when={shell.omitted()}>
        <text fg={props.theme.text.muted}>Earlier output omitted · showing recent output</text>
      </Show>
      <scrollbox
        ref={(box: ScrollBoxRenderable) => {
          setArea(box);
        }}
        height={height()}
        stickyScroll
        stickyStart="bottom"
        scrollbarOptions={{ visible: false }}
      >
        <Show when={note()}>
          <text fg={props.theme.text.base}>{note()}</text>
        </Show>
        <text
          ref={(text: TextRenderable) => {
            setView(text);
          }}
          visible={note() === ''}
          fg={props.theme.text.base}
          wrapMode="word"
        />
      </scrollbox>
      <Show when={shell.problem()} keyed>
        {(problem: keyof typeof PROBLEMS): JSX.Element => (
          <text fg={props.theme.text.feedback.error.base}>{PROBLEMS[problem]}</text>
        )}
      </Show>
    </box>
  );
}
