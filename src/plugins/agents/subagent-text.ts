import type { Subagent } from '../../subagents.ts';

// The name of a subagent, also when opencode gives none.
export const nameOf = ({ name }: Subagent): string => name || 'untitled';
