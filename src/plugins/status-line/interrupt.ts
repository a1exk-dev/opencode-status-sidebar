// The Plugin copy of the press count of the interrupt key. It applies the rules of the host prompt,
// because the Plugin command runs before the host command and cannot read the host count.
// The copy is wrong after a press while the prompt input has no focus: no Plugin API tells the focus state.

// `deadlines` holds one time in ms for each counted press: 5 seconds after that press. A time leaves the list
// when it passes.
export type PressCount = { readonly count: number; readonly deadlines: ReadonlyArray<number> };

// The modes of the host prompt.
export type PromptMode = 'normal' | 'shell';

export type Press = {
  readonly running: boolean;
  readonly mode: PromptMode;
  readonly now: number;
};

export const NO_PRESSES: PressCount = { count: 0, deadlines: [] };

// The host sets the count to 0 at 5 seconds after each press. A later press does not stop that reset.
export const RESET_MS = 5000;

// At this count the host interrupts the reply and sets the count to 0.
const INTERRUPT_COUNT = 2;

export function settle(
  presses: PressCount,
  state: { readonly running: boolean; readonly now: number },
): PressCount {
  const deadlines = presses.deadlines.filter((deadline) => deadline > state.now);
  const count = !state.running || deadlines.length < presses.deadlines.length ? 0 : presses.count;
  return count === presses.count && deadlines.length === presses.deadlines.length
    ? presses
    : { count, deadlines };
}

// The host does not count a press while no reply runs, or in shell mode.
export function press(presses: PressCount, input: Press): PressCount {
  if (!input.running || input.mode === 'shell') {
    return presses;
  }
  const settled = settle(presses, input);
  const count = settled.count + 1;
  return {
    count: count >= INTERRUPT_COUNT ? 0 : count,
    deadlines: [...settled.deadlines, input.now + RESET_MS],
  };
}
