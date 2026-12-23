import type { BoxRenderable } from '@opentui/core';
import { KeyEvent } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer, useTerminalDimensions } from '@opentui/solid';
import { createContext, createSignal, getOwner, onCleanup, Show, useContext } from 'solid-js';
import type { Host, KeymapCommand } from '../src/host.ts';

type Dialog = Host['ui']['dialog'];
type DialogOptions = Parameters<Dialog['set']>[0];
type Shown = {
  readonly render: Parameters<Dialog['show']>[0];
  readonly onClose: Parameters<Dialog['show']>[1];
};
type Layer = ReturnType<Parameters<Host['keymap']['layer']>[0]>;

// The Plugin reads no field of the event of a key.
const keyEvent = (): KeyEvent =>
  new KeyEvent({
    name: '',
    ctrl: false,
    meta: false,
    shift: false,
    option: false,
    sequence: '',
    number: false,
    raw: '',
    eventType: 'press',
    source: 'raw',
  });

// The host draws each dialog below its keymap provider.
const KeymapContext = createContext<true>();

const WIDTHS = { medium: 60, large: 88, xlarge: 116 } as const;

export type FakeDialogs = {
  readonly dialog: Dialog;
  // Like the host, it removes a layer with its Solid owner. With no owner, the host is the owner, and `removeLayers` removes it.
  readonly layer: Host['keymap']['layer'];
  // Removes the layers of the Plugin, as the host does when the Plugin stops.
  readonly removeLayers: () => void;
  // Draws the open dialog above the screen.
  readonly View: () => JSX.Element;
  readonly isOpen: () => boolean;
  readonly options: () => DialogOptions;
  // The box of the open dialog.
  readonly area: () => BoxRenderable | undefined;
  // Runs the command of a key. The newest layer is the first, and the next layer follows when a command gives `false`. `escape`
  // then closes the dialog. With a text selection, `escape` only clears the selection.
  readonly press: (key: string) => void;
  // The mode of the keymap.
  readonly mode: () => string;
  // Sets the mode of the screen with no dialog. It is `composer` in the session of a subagent.
  readonly setScreenMode: (mode: string) => void;
  // Selects a command in the palette, which closes before the command runs.
  readonly runFromPalette: (title: string) => void;
  // Runs a slash command from the prompt.
  readonly runSlash: (name: string) => void;
  // The text next to a slash command in the prompt.
  readonly describe: (name: string) => string | undefined;
};

// The dialogs and the keys of the host. The rules are those of `ui/dialog.tsx` in opencode.
export function fakeDialogs(): FakeDialogs {
  const [shown, setShown] = createSignal<Shown>();
  const [options, setOptions] = createSignal<DialogOptions>({});
  const [screenMode, setScreenMode] = createSignal('base');
  const layers = new Set<() => Layer>();
  let area: BoxRenderable | undefined;
  let renderer: ReturnType<typeof useRenderer> | undefined;
  const clear = (): void => {
    shown()?.onClose?.();
    setShown(undefined);
  };
  const mode = (): string => (shown() === undefined ? screenMode() : 'modal');
  // The reachable commands, from the newest layer to the oldest one.
  const reachable = (): ReadonlyArray<KeymapCommand> =>
    [...layers].toReversed().flatMap((factory) => {
      const layer = factory();
      const wanted = layer.mode ?? 'base';
      return wanted === 'global' || wanted === mode() ? (layer.commands ?? []) : [];
    });
  // The palette and the slash commands give no event to the command.
  const findCommand = (matches: (command: KeymapCommand) => boolean): KeymapCommand => {
    const command = reachable().find(matches);
    if (command === undefined) {
      throw new Error('The Plugin has no such command.');
    }
    return command;
  };
  return {
    dialog: {
      show: (render, onClose) => {
        shown()?.onClose?.();
        setOptions({ size: 'medium', centered: false });
        setShown({ render, onClose });
      },
      set: (next) => {
        setOptions({ size: next.size ?? 'medium', centered: next.centered ?? false });
      },
      clear,
    },
    removeLayers: () => {
      layers.clear();
    },
    layer: (factory) => {
      for (const { id, bind } of factory().commands ?? []) {
        if (id === undefined && !bind) {
          throw new Error('An inline command must have a binding.');
        }
      }
      const hasOwner = getOwner() !== null;
      // This is Solid and not React, so a function that is not a component can read a context.
      // oxlint-disable-next-line react-hooks/rules-of-hooks
      if (hasOwner && useContext(KeymapContext) === undefined) {
        throw new Error('Keymap.Provider is missing');
      }
      layers.add(factory);
      if (hasOwner) {
        onCleanup(() => layers.delete(factory));
      }
    },
    isOpen: () => shown() !== undefined,
    options,
    area: () => area,
    mode,
    setScreenMode,
    runFromPalette: (title) => {
      clear();
      void findCommand((command) => command.palette === true && command.title === title).run();
    },
    runSlash: (name) => {
      void findCommand(({ slash }) => slash?.name === name).run();
    },
    describe: (name) => findCommand(({ slash }) => slash?.name === name).description,
    press: (key) => {
      if (key === 'escape' && renderer?.getSelection()) {
        renderer.clearSelection();
        return;
      }
      // Only a command with an id gets the event.
      const isDone = reachable()
        .filter(({ bind }) => bind === key)
        .some(({ id, run }) => (id === undefined ? run() : run(undefined, keyEvent())) !== false);
      if (!isDone && key === 'escape') {
        clear();
      }
    },
    View: (): JSX.Element => {
      const size = useTerminalDimensions();
      renderer = useRenderer();
      let dismiss = false;
      return (
        <Show when={shown()} keyed>
          {(dialog: Shown): JSX.Element => (
            <box
              position="absolute"
              left={0}
              top={0}
              zIndex={3000}
              width={size().width}
              height={size().height}
              alignItems="center"
              justifyContent={options().centered ? 'center' : 'flex-start'}
              paddingTop={options().centered ? 0 : size().height / 4}
              onMouseDown={() => {
                dismiss = Boolean(renderer?.getSelection());
              }}
              onMouseUp={() => {
                if (dismiss) {
                  dismiss = false;
                  return;
                }
                clear();
              }}
            >
              <box
                ref={(box: BoxRenderable) => {
                  area = box;
                }}
                width={WIDTHS[options().size ?? 'medium']}
                maxWidth={size().width - 2}
                paddingTop={1}
                backgroundColor="#101010"
                onMouseUp={(event) => {
                  dismiss = false;
                  event.stopPropagation();
                }}
              >
                <KeymapContext.Provider value={true}>{dialog.render()}</KeymapContext.Provider>
              </box>
            </box>
          )}
        </Show>
      );
    },
  };
}
