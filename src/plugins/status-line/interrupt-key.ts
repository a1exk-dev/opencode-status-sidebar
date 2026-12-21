import { createSignal } from 'solid-js';
import type { Host } from '../../host.ts';
import type { PromptMode } from './interrupt.ts';
import { NO_PRESSES, press, RESET_MS, settle } from './interrupt.ts';

// The state of the session that the Status line shows. The shadow command reads this state at each press.
export type PressSource = { readonly running: () => boolean; readonly mode: () => PromptMode };

export type InterruptKey = {
  // True while the count is more than 0.
  readonly armed: () => boolean;
  // Sets the session that the count follows, with a count of 0. `undefined` stops the count.
  readonly follow: (source: PressSource | undefined) => void;
  // Applies the reset rules at this time. When a computation calls `settle`, the computation tracks `running`.
  readonly settle: () => void;
  readonly dispose: () => void;
};

// Counts the presses of the interrupt key with a shadow command. The command has the host id and binds no key,
// so it runs on each press of the host key, also a user key from cli.json. Priority 1 puts it before the host
// command, and `false` lets the host command run next.
// Call it with no Solid owner: the host then makes the layer under its own owner, which has the keymap provider.
export function watchInterruptKey(keymap: Host['keymap']): InterruptKey {
  const [presses, setPresses] = createSignal(NO_PRESSES);
  let source: PressSource | undefined;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const settleAt = (now: number): void => {
    const running = source?.running() ?? false;
    setPresses((previous) => settle(previous, { running, now }));
  };
  const clearTimers = (): void => {
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers.clear();
  };
  keymap.layer(() => ({
    mode: 'global',
    priority: 1,
    commands: [
      {
        id: 'session.interrupt',
        title: 'Interrupt session',
        group: 'Session',
        bind: false,
        run: (): false => {
          const now = Date.now();
          const input = {
            running: source?.running() ?? false,
            mode: source?.mode() ?? 'normal',
            now,
          };
          setPresses((previous) => press(previous, input));
          // As the host does, each press starts its own reset. The reset uses at least the deadline of its press.
          const timer = setTimeout(() => {
            timers.delete(timer);
            settleAt(Math.max(Date.now(), now + RESET_MS));
          }, RESET_MS);
          timers.add(timer);
          return false;
        },
      },
    ],
  }));
  return {
    armed: () => presses().count > 0,
    follow: (next) => {
      source = next;
      clearTimers();
      setPresses(NO_PRESSES);
    },
    settle: () => settleAt(Date.now()),
    dispose: clearTimers,
  };
}
