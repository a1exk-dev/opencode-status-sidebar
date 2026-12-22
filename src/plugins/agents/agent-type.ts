import type { WidthMethod } from '@opentui/core';
import { cutEnd } from '../../parts/cut.ts';

// The maximum number of terminal columns of an agent type.
const AGENT_COLUMNS = 10;

// The agent type as a row shows it. It is empty when opencode gives none.
export const agentTypeText = (agent: string | undefined, widthMethod: WidthMethod): string =>
  cutEnd(agent ?? '', AGENT_COLUMNS, widthMethod);
