// PROTOTYPE. The public types of an External Sidebar plugin. It must not import settings.ts, host.ts, or rpc.ts.
import type { JSX } from '@opentui/solid';
import type { Parts } from '../parts/context.ts';
import type { Setting, SettingValue } from '../settings/setting.ts';

export type OwnValues = Readonly<Record<string, SettingValue>>;
export type OwnSettings<Values extends OwnValues = OwnValues> = {
  readonly [Name in keyof Values]: Setting<Values[Name]>;
};
export type OwnReaders<Values extends OwnValues> = {
  readonly [Name in keyof Values]: () => Values[Name];
};
export type SidebarPluginContent = {
  readonly render: () => JSX.Element;
  readonly count?: () => JSX.Element;
  readonly summary?: () => JSX.Element;
};
export type PublicInput = { readonly sessionID: () => string };
export type ExternalSidebarPlugin<Values extends OwnValues = OwnValues> = {
  readonly id: string;
  readonly title: string;
  readonly settings?: OwnSettings<Values>;
  readonly create: (
    input: PublicInput & { readonly settings: OwnReaders<Values> },
  ) => SidebarPluginContent;
};

// What crosses from the Sidebar to the copy of the shared parts. The author does not see it.
export type Internal = { readonly parts: Parts; readonly titleRoom: () => number };
export type WireInput = PublicInput & {
  readonly settings: OwnReaders<OwnValues>;
  readonly internal: Internal;
};
