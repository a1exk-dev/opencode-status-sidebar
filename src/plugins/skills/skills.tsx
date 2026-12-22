import { isDeepStrictEqual } from 'node:util';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, Show } from 'solid-js';
import { ClosedList } from '../../parts/closed-list.tsx';
import { useParts } from '../../parts/context.ts';
import { LongList } from '../../parts/long-list.tsx';
import { Tally } from '../../parts/tally.tsx';
import type { SessionData } from '../../session-data.ts';
import { createCountedSessions } from '../counted-sessions.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { DescribedSkill } from './described-skill.tsx';
import type { ListedSkill, ShownSkill, SkillList } from './skill-list.ts';
import { readSkillList } from './skill-list.ts';
import { AvailableSkillRow, SkillRow } from './skill-row.tsx';
import { tallyItems } from './tally-items.ts';

function createSkillList(session: SessionData): () => SkillList {
  const counted = createCountedSessions(session);
  // The messages change many times while a reply runs. The same skills draw nothing again.
  return createMemo(() => readSkillList(session, counted()), undefined, {
    equals: isDeepStrictEqual,
  });
}

// The skills that the session and its subagents used, and the source of each skill.
export function skillsPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls each function inside the error boundary of the Sidebar plugin. Each of them makes its own list, so an
  // error in the list stays inside that boundary.
  return {
    id: 'skills',
    title: 'Skills',
    render: (): JSX.Element => {
      const list = createSkillList(session);
      return (
        // Each session gets its own body, so its lists and its description start closed.
        <Show when={session.sessionID()} keyed>
          <Body used={list().used} available={list().available} />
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

function Body(props: Pick<SkillList, 'used' | 'available'>): JSX.Element {
  const parts = useParts();
  // The skill with the open description. Only 1 description is open, also with the 2 lists.
  const [openID, setOpenID] = createSignal<string>();
  const described = (skill: ListedSkill, row: () => JSX.Element): JSX.Element => (
    <DescribedSkill
      description={skill.description}
      open={openID() === skill.id}
      onToggle={() => setOpenID(openID() === skill.id ? undefined : skill.id)}
    >
      {row()}
    </DescribedSkill>
  );
  return (
    <>
      {props.used.length > 0 ? (
        <LongList each={props.used}>
          {(skill): JSX.Element => described(skill, (): JSX.Element => <SkillRow skill={skill} />)}
        </LongList>
      ) : (
        <text fg={parts.theme.text.muted}>no skills used yet</text>
      )}
      <ClosedList text={`${props.available.length} more available`} each={props.available}>
        {(skill): JSX.Element =>
          described(skill, (): JSX.Element => <AvailableSkillRow skill={skill} />)
        }
      </ClosedList>
    </>
  );
}

// The right side of the folded title row.
function Summary(props: { readonly used: ReadonlyArray<ShownSkill> }): JSX.Element {
  const parts = useParts();
  const tally = createMemo(() => tallyItems(props.used, parts.theme));
  return <Tally items={tally().items} short={tally().short} />;
}
