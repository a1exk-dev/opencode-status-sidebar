import { createEffect, createMemo, on } from 'solid-js';
import type { Host, Model, SessionMessage } from './host.ts';

// Names a model. 2 providers can offer a model with the same `id`.
export type ModelRef = { readonly id: string; readonly providerID: string };

// The data of the current session for the Sidebar plugins. Each member is a Solid accessor. A change of the session tab
// changes the values, so a Sidebar plugin stays the same.
export type SessionData = {
  readonly messages: () => ReadonlyArray<SessionMessage>;
  // The id of the first reverted message. It is undefined when no revert is active.
  readonly revertedFrom: () => string | undefined;
  // The models that opencode offers in the session folder. It is empty until opencode has the list.
  readonly models: () => ReadonlyArray<Model>;
  // The model that the prompt has selected.
  readonly selectedModel: () => ModelRef | undefined;
};

type CurrentSession = {
  readonly sessionID: () => string;
  // The session folder. It is undefined when opencode does not have the session.
  readonly directory: () => string | undefined;
};

export function createSessionData(
  { data, ui }: Pick<Host, 'data' | 'ui'>,
  { sessionID, directory }: CurrentSession,
): SessionData {
  const modelList = data.location.model;
  // opencode loads the list only for the folders that it uses. This is the session folder while it has no list.
  const folderWithNoList = createMemo(() => {
    const folder = directory();
    return folder !== undefined && modelList.list({ directory: folder }) === undefined
      ? folder
      : undefined;
  });
  createEffect(
    on(folderWithNoList, (folder) => {
      if (folder !== undefined) {
        // After a failed request, the list stays empty.
        modelList.sync({ directory: folder }).catch(() => undefined);
      }
    }),
  );
  return {
    messages: () => data.session.message.list(sessionID()),
    revertedFrom: () => data.session.get(sessionID())?.revert?.messageID,
    models: () => {
      const folder = directory();
      return (folder === undefined ? undefined : modelList.list({ directory: folder })) ?? [];
    },
    selectedModel: () => {
      const selected = ui.model.current();
      // `modelID` of the prompt holds the `id` of the model list, not its `modelID`.
      return selected && { id: selected.modelID, providerID: selected.providerID };
    },
  };
}
