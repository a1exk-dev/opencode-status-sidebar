import type { JSX } from '@opentui/solid';

// One foldable part of the sidebar.
export type Section = {
  readonly id: string;
  readonly title: string;
  readonly render: () => JSX.Element;
  // The text at the right of the title row when the Section is expanded.
  readonly count?: () => string;
  // The text at the right of the title row when the Section is folded.
  readonly summary?: () => string;
  // The fold state when the store has no value for the Section. Not given means expanded.
  readonly defaultFolded?: boolean;
};

// The stored fold state of each Section id.
export type Folded = Readonly<Record<string, boolean>>;

export function isFolded(section: Section, folded: Folded): boolean {
  return folded[section.id] ?? section.defaultFolded ?? false;
}

export type SectionRow = {
  readonly section: Section;
  readonly folded: boolean;
  // A rule above the title row, between this Section and the Section before it.
  readonly ruleAbove: boolean;
  // A blank row above the rule, after the body of an expanded Section.
  readonly gapAbove: boolean;
};

// The Sections in registry order, each with its fold state and the space above its title row.
export function sectionRows(sections: ReadonlyArray<Section>, folded: Folded): Array<SectionRow> {
  return sections.map((section, index) => {
    const previous = sections[index - 1];
    return {
      section,
      folded: isFolded(section, folded),
      ruleAbove: previous !== undefined,
      gapAbove: previous !== undefined && !isFolded(previous, folded),
    };
  });
}
