// A name can hold line breaks, for example a shell command. Gives the name on 1 line.
export const oneLine = (text: string): string => text.replaceAll(/\s*[\n\r\t]\s*/g, ' ');
