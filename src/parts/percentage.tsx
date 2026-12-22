import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import type { SidebarTheme } from '../theme.ts';
import { useParts } from './context.ts';

const WARNING_FROM = 50;
const ERROR_FROM = 85;

function levelColor(percent: number, theme: SidebarTheme): RGBA {
  const { success, warning, error } = theme.text.feedback;
  if (percent >= ERROR_FROM) {
    return error.base;
  }
  return percent >= WARNING_FROM ? warning.base : success.base;
}

// A percentage in the color of its level. The text and the color use the same value, so they always agree. The caller
// rounds the value to keep the text short.
export function Percentage(props: { readonly value: number }): JSX.Element {
  const parts = useParts();
  return (
    <text flexShrink={0} wrapMode="none" fg={levelColor(props.value, parts.theme)}>
      {`${props.value}%`}
    </text>
  );
}
