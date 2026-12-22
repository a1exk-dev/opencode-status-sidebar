// The tool of opencode that loads a skill.
export const SKILL_TOOL = 'skill';

// The line that opencode writes after the instructions of a skill.
const FOLDER_LINE = /^Base directory for this skill: (.+)$/gm;

// The instructions can have the same line, so the last line counts.
const lastFolderLine = (text: string | undefined): RegExpExecArray | undefined =>
  Array.from((text ?? '').matchAll(FOLDER_LINE)).at(-1);

// The folder in the text of a skill.
export const folderIn = (text: string | undefined): string | undefined => lastFolderLine(text)?.[1];

// The part of the text of a skill that `folderIn` needs.
export const folderLineOf = (text: string | undefined): string => lastFolderLine(text)?.[0] ?? '';
