import type { BoxRenderable } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer, useTerminalDimensions } from '@opentui/solid';
import { createSignal, getOwner, onCleanup, Show } from 'solid-js';
import type { Host } from '../src/host.ts';

type Dialog = Host['ui']['dialog'];
type DialogOptions = Parameters<Dialog['set']>[0];
type Shown = {
  readonly render: Parameters<Dialog['show']>[0];
  readonly onClose: Parameters<Dialog['show']>[1];
};
type Layer = ReturnType<Parameters<Host['keymap']['layer']>[0]>;

const WIDTHS = { medium: 60, large: 88, xlarge: 116 } as const;

export type FakeDialogs = {
  readonly dialog: Dialog;
  readonly layer: Host['keymap']['layer'];
  // Draws the open dialog above the screen.
  readonly View: () => JSX.Element;
  readonly isOpen: () => boolean;
  readonly options: () => DialogOptions;
  // The box of the open dialog.
  readonly area: () => BoxRenderable | undefined;
  // Runs the commands of a key. `escape` closes the dialog, or only clears the text selection when there is one.
  readonly press: (key: string) => void;
};

// The dialogs and the keys of the host. The rules are those of `ui/dialog.tsx` in opencode.
export function fakeDialogs(): FakeDialogs {
  const [shown, setShown] = createSignal<Shown>();
  const [options, setOptions] = createSignal<DialogOptions>({});
  const layers = new Set<() => Layer>();
  let area: BoxRenderable | undefined;
  let renderer: ReturnType<typeof useRenderer> | undefined;
  const clear = (): void => {
    shown()?.onClose?.();
    setShown(undefined);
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
    layer: (factory) => {
      for (const { id, bind } of factory().commands ?? []) {
        if (id === undefined && !bind) {
          throw new Error('An inline command must have a binding.');
        }
      }
      layers.add(factory);
      if (getOwner() !== null) {
        onCleanup(() => layers.delete(factory));
      }
    },
    isOpen: () => shown() !== undefined,
    options,
    area: () => area,
    press: (key) => {
      const mode = shown() === undefined ? 'base' : 'modal';
      if (key === 'escape' && mode === 'modal') {
        if (renderer?.getSelection()) {
          renderer.clearSelection();
        } else {
          clear();
        }
        return;
      }
      for (const factory of layers) {
        const layer = factory();
        if ((layer.mode ?? 'base') === mode) {
          void layer.commands?.find(({ bind }) => bind === key)?.run();
        }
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
                {dialog.render()}
              </box>
            </box>
          )}
        </Show>
      );
    },
  };
}
