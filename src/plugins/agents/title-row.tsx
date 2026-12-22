import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import { Tally } from '../../parts/tally.tsx';
import { tallyItems } from './tally-items.ts';
import type { WorkList } from './work-list.ts';

// The right side of the folded title row.
export function WorkTally(props: { readonly list: WorkList }): JSX.Element {
  const parts = useParts();
  return <Tally items={tallyItems(props.list, parts.theme)} />;
}
