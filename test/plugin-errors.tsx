import type { JSX } from '@opentui/solid';
import { expect } from 'vitest';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import { openExternal, TODO } from './open-external.ts';

type Create = SidebarPlugin['create'];

const fail = (): never => {
  throw new Error('no data');
};
const drawOslo = (): JSX.Element => <text>Oslo</text>;

// Each function of an External Sidebar plugin whose error shows in the body, with a `create` that has this error.
export const BODY_ERRORS: ReadonlyArray<[string, Create]> = [
  ['create', fail],
  ['render', () => ({ render: fail })],
  ['count', () => ({ render: drawOslo, count: fail })],
];

export const failingSummary: Create = () => ({ render: drawOslo, summary: fail });

// Call this after you add an External Sidebar plugin with the title `Weather` and `failingSummary`.
export async function expectSummaryError(): Promise<void> {
  const { rows, clickOn } = await openExternal();
  await clickOn('Weather');
  expect(await rows()).toEqual([...TODO, `▶\uFE0E Weather:${'Error'.padStart(20)}`]);
  await clickOn('Weather');
  expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Error: no data']);
}
