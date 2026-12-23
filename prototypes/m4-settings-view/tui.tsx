// PROTOTYPE, wipe me. The real Sidebar, with a settings view that changes it. See README.md.
import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createEffect, createRoot, createSignal, onCleanup } from 'solid-js';
import pkg from '../../package.json' with { type: 'json' };
import { runGit } from '../../src/header/run-git.ts';
import { start } from '../../src/tui.tsx';
import { MODE, SIDEBAR, valueOf } from './settings.ts';
import { SettingsView } from './view.tsx';

export default Plugin.define({
  id: 'opencode-status-sidebar',
  setup: (context: any) => {
    const theme = context.theme;
    let isOpen = false;
    const close = (): void => { if (isOpen) context.ui.dialog.clear(); };
    const toggle = (): void => {
      if (isOpen) return close();
      context.ui.dialog.show(() => <SettingsView context={context} close={close} />, () => { isOpen = false; });
      isOpen = true;
    };
    const Gear = (): JSX.Element => {
      const [hover, setHover] = createSignal(false);
      return (
        <box flexShrink={0} onMouseUp={toggle} onMouseOver={() => setHover(true)} onMouseOut={() => setHover(false)}>
          <text wrapMode="none" fg={hover() ? theme.hue.accent[500] : theme.text.muted}>{'\uf013'}</text>
        </box>
      );
    };
    const footer = (): JSX.Element => (
      <box width="100%">
        <text wrapMode="none" fg={theme.text.muted}>{`opencode: ${context.app.version}`}</text>
        <box flexDirection="row" width="100%">
          <text wrapMode="none" fg={theme.text.muted}>{`status-sidebar: ${pkg.version}, inherit`}</text>
          <box flexGrow={1} />
          <Gear />
        </box>
      </box>
    );

    // `start` claims its slots one time. The prototype claims them again after each change of `sidebar` and `sidebarMode`.
    const claims: any[] = [];
    const ui = Object.create(context.ui, {
      slot: { value: (claim: any) => { claims.push(claim); return () => undefined; } },
    });
    const stop = start(
      Object.create(context, { ui: { value: ui } }),
      (props) => <PluginContextProvider value={context}>{props.children}</PluginContextProvider>,
      runGit,
    );
    const stopSlots = createRoot((dispose) => {
      createEffect(() => {
        if (valueOf(SIDEBAR) !== true) return;
        const mode = String(valueOf(MODE));
        const releases = claims.map((claim) => {
          const path = claim.replace;
          return context.ui.slot({ [mode]: path, render: path === 'sidebar.footer' ? footer : claim.render });
        });
        onCleanup(() => { for (const release of releases) release(); });
      });
      return dispose;
    });
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [{
        id: 'status-sidebar.settings', title: 'Status sidebar settings', group: 'Status sidebar', palette: true,
        slash: { name: 'status-sidebar' }, bind: '<leader>k', run: toggle,
      }],
    }));
    // The Sidebar shows only in a session. An empty session needs no model.
    void context.client.session.create({}).then((session: any) => {
      context.ui.router.navigate({ type: 'session', sessionID: session.id });
    });
    return () => { stopSlots(); stop(); };
  },
});
