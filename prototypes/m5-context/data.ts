// PROTOTYPE. Fake states of the context window.
export type Tokens = { readonly cached: number; readonly input: number; readonly output: number };
export type Usage = {
  // Not given: no reply since the start of the session or since the last compaction.
  readonly tokens?: Tokens;
  // Not given: the model has no known limit.
  readonly limit?: number;
  readonly note?: 'compacted' | 'interrupted';
};
export const STATES: ReadonlyArray<{ readonly name: string; readonly usage: Usage }> = [
  { name: '9%', usage: { tokens: { cached: 15_100, input: 2_204, output: 1_098 }, limit: 200_000 } },
  { name: '62%', usage: { tokens: { cached: 109_300, input: 11_250, output: 3_481 }, limit: 200_000 } },
  { name: '91%', usage: { tokens: { cached: 871_020, input: 31_404, output: 7_616 }, limit: 1_000_000 } },
  { name: 'over the limit', usage: { tokens: { cached: 128_000, input: 6_212, output: 3_100 }, limit: 128_000 } },
  { name: 'no reply yet', usage: { limit: 200_000 } },
  { name: 'compacted', usage: { limit: 200_000, note: 'compacted' } },
  { name: 'no known limit', usage: { tokens: { cached: 15_100, input: 2_204, output: 1_098 } } },
  { name: 'interrupted', usage: { tokens: { cached: 109_300, input: 11_250, output: 3_481 }, limit: 200_000, note: 'interrupted' } },
];
