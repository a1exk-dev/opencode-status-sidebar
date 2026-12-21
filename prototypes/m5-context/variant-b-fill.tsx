// PROTOTYPE, second round: variant B with a clear fill level. The answers of the Operator for the states apply here:
// 0 before the first reply, `compacted` after a compaction, `~` after an interrupted reply, and `no limit known`.
import { Show } from 'solid-js';
import type { Usage } from './data.ts';
import { BODY, cells, level, type Part, percent, Row, short, total, type Tone, type Variant } from './kit.tsx';

const about = (usage: Usage): string => (usage.note === 'interrupted' ? '~' : '');
const share = (usage: Usage): Part => {
  const value = percent(usage);
  if (usage.note === 'compacted' || value === undefined) return { text: '–', tone: 'muted' };
  return { text: `${about(usage)}${value}%`, tone: usage.tokens ? level(value) : 'muted' };
};
const amount = (usage: Usage): Part => {
  if (usage.note === 'compacted') return { text: 'compacted', tone: 'muted' };
  return { text: `${about(usage)}${short(total(usage))}${usage.limit ? ` / ${short(usage.limit)}` : ''}`, tone: 'muted' };
};
const both = (usage: Usage): ReadonlyArray<Part> =>
  usage.note === 'compacted' || !usage.limit ? [amount(usage)] : [amount(usage), { ...share(usage), text: `  ${share(usage).text}` }];

type Kind = 'line' | 'two bars' | 'texture';
// The cells of each part in `width` cells, where `scale` tokens are the full width.
function split(usage: Usage, width: number, scale: number): readonly [number, number, number] {
  const tokens = usage.tokens;
  if (!tokens) return [0, 0, 0];
  const used = Math.max(3, cells((100 * total(usage)) / scale, width));
  const size = (value: number): number => Math.max(1, Math.round((used * value) / total(usage)));
  const input = size(tokens.input);
  const output = size(tokens.output);
  return [used - input - output, input, output];
}

const make = (name: string, kind: Kind): Variant => ({
  name,
  body: (props) => {
    const usage = () => props.usage;
    const tone = () => share(usage()).tone;
    const right = () => ` ${share(usage()).text}`.padStart(5);
    const width = () => BODY - right().length;
    const filled = () => cells(percent(usage()) ?? 0, width());
    const textured = () => split(usage(), width(), Math.max(usage().limit ?? 0, total(usage())));
    const parts = () => split(usage(), BODY, total(usage()));
    const texture = kind === 'texture';
    const line = (label: string, value: number, mark: string, own: Tone) => (
      <Row theme={props.theme} left={[{ text: `${mark} `, tone: own }, { text: label, tone: 'muted' }]} right={[{ text: short(value), tone: 'base' }]} />
    );
    return (
      <>
        <Show when={usage().limit} fallback={<Row theme={props.theme} left={[{ text: 'no limit known', tone: 'muted' }]} />}>
          <Show when={texture} fallback={
            <Row theme={props.theme}
              left={[{ text: '━'.repeat(filled()), tone: tone() }, { text: '─'.repeat(width() - filled()), tone: 'faint' }]}
              right={[{ text: right(), tone: 'base' }]} />
          }>
            <Row theme={props.theme}
              left={[
                { text: '█'.repeat(textured()[0]), tone: tone() },
                { text: '▓'.repeat(textured()[1]), tone: tone() },
                { text: '▒'.repeat(textured()[2]), tone: tone() },
                { text: '─'.repeat(width() - textured()[0] - textured()[1] - textured()[2]), tone: 'faint' },
              ]}
              right={[{ text: right(), tone: 'base' }]} />
          </Show>
        </Show>
        <Show when={kind === 'two bars' && usage().tokens}>
          <Row theme={props.theme} left={[
            { text: '▀'.repeat(parts()[0]), tone: 'accent' },
            { text: '▀'.repeat(parts()[1]), tone: 'muted' },
            { text: '▀'.repeat(parts()[2]), tone: 'base' },
          ]} />
        </Show>
        <Show when={usage().tokens} keyed>
          {(tokens) => (
            <>
              {line('from the cache', tokens.cached, texture ? '█' : '■', texture ? tone() : 'accent')}
              {line('new input', tokens.input, texture ? '▓' : '■', texture ? tone() : 'muted')}
              {line('last reply', tokens.output, texture ? '▒' : '■', texture ? tone() : 'base')}
            </>
          )}
        </Show>
      </>
    );
  },
  expanded: (usage) => [amount(usage)],
  folded: both,
});
export const B1 = make('level bar', 'line');
export const B2 = make('2 bars', 'two bars');
export const B3 = make('textures', 'texture');
