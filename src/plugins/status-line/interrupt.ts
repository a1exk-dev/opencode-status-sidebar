// The Plugin copy of the press count of the interrupt key. It applies the rules of the host prompt,
// because the Plugin command runs before the host command and cannot read the host count.
// The copy is wrong after a press while the prompt input has no focus: no Plugin API tells the focus state.

// `deadlines` holds the time in ms at 5 seconds after each counted press that has not come yet.
export type Armed = { readonly count: number; readonly deadlines: ReadonlyArray<number> };

export type Press = {
  readonly running: boolean;
  readonly mode: string;
  readonly now: number;
};

export const DISARMED: Armed = { count: 0, deadlines: [] };

// The host sets the count to 0 at 5 seconds after each press. A later press does not stop that reset.
export const ARMED_MS = 5000;

// At this count the host interrupts the reply and sets the count to 0.
const INTERRUPT_COUNT = 2;

export function settle(
  armed: Armed,
  state: { readonly running: boolean; readonly now: number },
): Armed {
  const deadlines = armed.deadlines.filter((deadline) => deadline > state.now);
  const count = !state.running || deadlines.length < armed.deadlines.length ? 0 : armed.count;
  return count === armed.count && deadlines.length === armed.deadlines.length
    ? armed
    : { count, deadlines };
}

// The host does not count a press while no reply runs, or in shell mode.
export function press(armed: Armed, input: Press): Armed {
  if (!input.running || input.mode === 'shell') {
    return armed;
  }
  const settled = settle(armed, input);
  const count = settled.count + 1;
  return {
    count: count >= INTERRUPT_COUNT ? 0 : count,
    deadlines: [...settled.deadlines, input.now + ARMED_MS],
  };
}
