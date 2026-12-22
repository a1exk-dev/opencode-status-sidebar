import { isDeepStrictEqual } from 'node:util';
import type { JSX } from '@opentui/solid';
import { createMemo, Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { LongList } from '../../parts/long-list.tsx';
import { Tally } from '../../parts/tally.tsx';
import type { SessionData } from '../../session-data.ts';
import type { SidebarPlugin } from '../plugin.ts';
import type { ShownSkill, SkillList } from './skill-list.ts';
import { readSkillList } from './skill-list.ts';
import { SkillRow } from './skill-row.tsx';
import { tallyItems } from './tally-items.ts';

// The messages change many times while a reply runs. The same skills draw nothing again.
const createSkillList = (session: SessionData): (() => SkillList) =>
  createMemo(() => readSkillList(session), undefined, { equals: isDeepStrictEqual });

// The skills that the session used, and the source of each skill.
export function skillsPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls each function inside the error boundary of the Sidebar plugin. Each of them makes its own list, so an
  // error in the list stays inside that boundary.
  return {
    id: 'skills',
    title: 'Skills',
    render: (): JSX.Element => {
      const list = createSkillList(session);
      return (
        // Each session gets its own body, so its list starts closed.
        <Show when={session.sessionID()} keyed>
          <Body used={list().used} />
        </Show>
      );
    },
    count: (): JSX.Element => {
      const list = createSkillList(session);
      const numbers = (): string => {
        const { used, total } = list();
        return total === undefined ? String(used.length) : `${used.length}/${total}`;
      };
      return <>{numbers()}</>;
    },
    summary: (): JSX.Element => {
      const list = createSkillList(session);
      return <Summary used={list().used} />;
    },
  };
}

function Body(props: { readonly used: ReadonlyArray<ShownSkill> }): JSX.Element {
  const parts = useParts();
  return (
    <>
      {props.used.length > 0 ? (
        <LongList each={props.used}>{(skill): JSX.Element => <SkillRow skill={skill} />}</LongList>
      ) : (
        <text fg={parts.theme.text.muted}>no skills used yet</text>
      )}
    </>
  );
}

// The right side of the folded title row.
function Summary(props: { readonly used: ReadonlyArray<ShownSkill> }): JSX.Element {
  const parts = useParts();
  const tally = createMemo(() => tallyItems(props.used, parts.theme));
  return <Tally items={tally().items} short={tally().short} />;
}
