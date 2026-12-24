import type { JSX } from '@opentui/solid';
import { useTheme } from '../../parts/context.ts';
import { Tally } from '../../parts/tally.tsx';
import { tallyItems } from './tally-items.ts';
import type { WorkList } from './work-list.ts';

// The right side of the folded title row.
export function WorkTally(props: { readonly list: WorkList }): JSX.Element {
  const theme = useTheme();
  return <Tally items={tallyItems(props.list, theme)} />;
}
