import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';

// Counts the parts that need a clock, so that the clock runs only while a part needs it.
export type Holds = {
  // True while at least 1 part needs the clock.
  readonly held: () => boolean;
  // Needs the clock while `needs` is true, until the current Solid owner ends.
  readonly holdWhile: (needs: () => boolean) => void;
};

export function createHolds(): Holds {
  const [holds, setHolds] = createSignal(0);
  return {
    held: createMemo(() => holds() > 0),
    holdWhile: (needs) => {
      const needed = createMemo(needs);
      createEffect(() => {
        if (needed()) {
          setHolds((value) => value + 1);
          onCleanup(() => {
            setHolds((value) => value - 1);
          });
        }
      });
    },
  };
}
