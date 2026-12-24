// Plays the sample session in opencode and gives the captures for the 2 images.
import { setTimeout as sleep } from 'node:timers/promises';
import { TOAST_TITLE } from '../../src/toast.ts';
import type { FakeModel } from '../sample-session/fake-model.ts';
import { MODEL_NAME } from '../sample-session/sample-home.ts';
import type { Session, Turn } from '../sample-session/session.ts';
import type { Terminal, WaitOptions } from './terminal.ts';

export interface Captures {
  readonly sidebar: string;
  readonly settings: string;
}

const START_TIMEOUT_MS = 90_000;
// opencode draws the first screen before it accepts a prompt, and it needs time between 2 turns.
const START_MS = 1500;
const TURN_MS = 700;
const TOAST_GAP_MS = 2500;
// The images show the time of the subagents that run. A fixed time makes 2 runs equal.
const SIDEBAR_SECONDS = 22;
const SETTINGS_SECONDS = 26;

// This sequence keeps each title row in the Sidebar while its other rows go away.
const TITLES = ['Context', 'Speed', 'Todo', 'Skills', 'MCP', 'Agents & shells'];
const EXPANDED = ['Context', 'Todo', 'Agents & shells'];

function waitForText(terminal: Terminal, text: string, options?: WaitOptions): Promise<void> {
  return terminal.waitFor(`"${text}"`, (rows) => rows.some((row) => row.includes(text)), options);
}

async function playTurn(
  terminal: Terminal,
  model: FakeModel,
  { prompt, lastText, steps, endingSubagent }: Turn,
  index: number,
  resultReply: string,
): Promise<void> {
  // The rows below the prompt belong to this turn.
  const shows = (text: string) => (rows: ReadonlyArray<string>) =>
    rows
      .slice(rows.findLastIndex((row) => row.includes(prompt)) + 1)
      .some((row) => row.includes(text));
  terminal.type(prompt);
  await waitForText(terminal, prompt);
  terminal.press('Enter');
  await terminal.waitFor(
    `the answer "${lastText}"`,
    (rows) => model.answeredSteps(index) >= steps.length && shows(lastText)(rows),
  );
  if (endingSubagent !== undefined) {
    await terminal.waitFor(
      `the result of the subagent "${endingSubagent}"`,
      (rows) => model.answeredSteps(index) > steps.length && shows(resultReply)(rows),
    );
  }
  await sleep(TURN_MS);
}

async function setFold(terminal: Terminal, title: string, expanded: boolean): Promise<void> {
  const row = new RegExp(`[▼▶] ${title}:`);
  await terminal.click(row);
  await waitForText(terminal, `${expanded ? '▼' : '▶'} ${title}:`);
}

async function waitForSeconds(terminal: Terminal, wanted: number): Promise<void> {
  await terminal.waitFor(`a subagent that runs for ${wanted} seconds`, (rows) =>
    rows.some((row) => Number(/ explore +(\d+)s/.exec(row)?.[1]) >= wanted),
  );
}

async function openSettings(terminal: Terminal): Promise<void> {
  terminal.type('/status-sidebar');
  await waitForText(terminal, 'Open the settings of');
  terminal.press('Enter');
  await waitForText(terminal, 'Status sidebar settings');
  terminal.press('Enter');
  await waitForText(terminal, 'Status sidebar settings › Plugins');
  terminal.press('Down');
  terminal.press('Down');
  await terminal.waitFor('the selected row "Todo"', (rows) =>
    rows.some((row) => /Todo +▲ ▼/.test(row)),
  );
}

export async function playSession(
  terminal: Terminal,
  model: FakeModel,
  session: Session,
): Promise<Captures> {
  // opencode shows the name of the model on its first screen.
  await waitForText(terminal, MODEL_NAME, { timeoutMs: START_TIMEOUT_MS });
  await sleep(START_MS);
  for (const [index, turn] of session.turns.entries()) {
    await playTurn(terminal, model, turn, index, session.resultReply);
  }
  await terminal.waitFor(
    'a screen with no toast',
    (rows) => rows.every((row) => !row.includes(TOAST_TITLE)),
    { holdMs: TOAST_GAP_MS },
  );
  for (const title of TITLES) {
    await setFold(terminal, title, false);
  }
  for (const title of EXPANDED) {
    await setFold(terminal, title, true);
  }
  await waitForSeconds(terminal, SIDEBAR_SECONDS);
  const sidebar = terminal.capture();
  await openSettings(terminal);
  await waitForSeconds(terminal, SETTINGS_SECONDS);
  return { sidebar, settings: terminal.capture() };
}
