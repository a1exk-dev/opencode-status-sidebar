// Runs one command in its own tmux server and controls it with keys and the mouse.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { killTree } from '../kill-tree.ts';
import { withoutVariationSelectors } from './capture.ts';
import type { TerminalSize } from './draw-capture.ts';

export interface TerminalOptions {
  // The folder for the socket and the config of tmux.
  readonly folder: string;
  readonly size: TerminalSize;
  readonly cwd: string;
  readonly env: Readonly<Record<string, string>>;
  readonly command: readonly [string, ...ReadonlyArray<string>];
}

export interface WaitOptions {
  readonly timeoutMs?: number;
  // The time that the test must stay true.
  readonly holdMs?: number;
}

export interface Terminal {
  // The screen with its colors, for `parseCapture`.
  capture(): string;
  type(text: string): void;
  press(key: 'Down' | 'Enter'): void;
  // Clicks the cell at the start of the text that the pattern finds.
  click(pattern: RegExp): Promise<void>;
  waitFor(
    what: string,
    test: (rows: ReadonlyArray<string>) => boolean,
    options?: WaitOptions,
  ): Promise<void>;
  // Ends tmux and each process that the command started. It is synchronous, so that a signal handler can call it.
  readonly stop: () => void;
}

const TMUX_TIMEOUT_MS = 10_000;
const WAIT_MS = 30_000;
const POLL_MS = 80;
const CLICK_MS = 40;
const PANE = 'sample';
// tmux keeps the screen of a command that stops, so that the error shows it.
const TMUX_CONFIG = `set -g status off
set -g remain-on-exit on
`;

export function startTerminal({ folder, size, cwd, env, command }: TerminalOptions): Terminal {
  const name = basename(command[0]);
  const config = join(folder, 'tmux.conf');
  const socket = join(folder, 'tmux.sock');
  writeFileSync(config, TMUX_CONFIG);
  const tmux = (...args: ReadonlyArray<string>): string =>
    execFileSync('tmux', ['-u', '-S', socket, '-f', config, ...args], {
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: TMUX_TIMEOUT_MS,
    });

  tmux(
    'new-session',
    '-d',
    '-s',
    PANE,
    '-x',
    String(size.columns),
    '-y',
    String(size.rows),
    '-c',
    cwd,
    'env',
    '-i',
    ...Object.entries(env).map(([key, value]) => `${key}=${value}`),
    ...command,
  );

  // Without the variation selectors, the index of a character is its column.
  const rows = () =>
    withoutVariationSelectors(tmux('capture-pane', '-p', '-t', PANE))
      .replace(/\n$/, '')
      .split('\n');
  const type = (text: string): void => {
    tmux('send-keys', '-t', PANE, '-l', text);
  };

  // tmux keeps the screen of a command that ended, but the screen does not change anymore.
  const ended = () => tmux('display-message', '-p', '-t', PANE, '#{pane_dead}').trim() === '1';
  const screenText = () =>
    rows()
      .filter((row) => row.trim() !== '')
      .join('\n');

  return {
    capture: () => tmux('capture-pane', '-e', '-p', '-N', '-t', PANE),
    type,
    press: (key) => {
      tmux('send-keys', '-t', PANE, key);
    },
    click: async (pattern) => {
      const screen = rows();
      const y = screen.findIndex((row) => pattern.test(row)) + 1;
      if (y === 0) {
        throw new Error(`The screen does not show ${pattern}:\n${screenText()}`);
      }
      const x = (screen[y - 1]?.search(pattern) ?? 0) + 1;
      // The mouse sequences of xterm: press, release, and a move to a corner, so that no row shows a hover color.
      type(`\u001B[<0;${x};${y}M`);
      await sleep(CLICK_MS);
      type(`\u001B[<0;${x};${y}m`);
      await sleep(CLICK_MS);
      type('\u001B[<35;4;4M');
    },
    waitFor: async (what, test, { timeoutMs = WAIT_MS, holdMs = 0 } = {}) => {
      const end = Date.now() + timeoutMs;
      let since: number | undefined;
      while (Date.now() < end) {
        since = test(rows()) ? (since ?? Date.now()) : undefined;
        if (since !== undefined && Date.now() - since >= holdMs) {
          return;
        }
        if (ended()) {
          throw new Error(`${name} ended before it showed ${what}. The screen:\n${screenText()}`);
        }
        await sleep(POLL_MS);
      }
      throw new Error(
        `${name} did not show ${what} in ${timeoutMs / 1000} seconds. The screen:\n${screenText()}`,
      );
    },
    stop: () => {
      try {
        killTree(Number(tmux('display-message', '-p', '-t', PANE, '#{pane_pid}')));
      } finally {
        tmux('kill-server');
      }
    },
  };
}
