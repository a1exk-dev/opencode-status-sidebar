// PROTOTYPE, wipe me. 4 variants of the shared parts of the Sidebar plugins. See README.md.
import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createSignal, Match, Switch } from 'solid-js';
import { PERCENTS } from './data.ts';
import { click, type Kit, tone } from './kit.tsx';
import { VariantA } from './variant-a.tsx';
import { VariantB } from './variant-b.tsx';
import { VariantC } from './variant-c.tsx';
import { VariantD } from './variant-d.tsx';

const VARIANTS = ['A', 'B', 'C', 'D'];
const NAMES = ['claude-tui', 'plain Unicode', 'colored edge', 'groups'];
const IDS = ['context', 'todo', 'mcp', 'agents'];

export default Plugin.define({
  id: 'prototype.shared-parts',
  setup: (context: any) => {
    const [variant, setVariant] = createSignal(Math.max(0, VARIANTS.indexOf(process.env['PROTO_VARIANT'] ?? 'A')));
    const [motion, setMotion] = createSignal(true);
    const [percent, setPercent] = createSignal(1);
    const [folded, setFolded] = createSignal<ReadonlyArray<string>>([]);
    const kit: Kit = {
      theme: context.theme,
      motion,
      percent: () => PERCENTS[percent()] ?? 0,
      nextPercent: () => setPercent((percent() + 1) % PERCENTS.length),
      folded: (id) => folded().includes(id),
      toggle: (id) => setFolded(folded().includes(id) ? folded().filter((other) => other !== id) : [...folded(), id]),
    };
    const go = (step: number): void => {
      setVariant((variant() + step + VARIANTS.length) % VARIANTS.length);
    };
    const Button = (props: { label: string; run: () => void }): JSX.Element => (
      <box onMouseDown={click(props.run)} backgroundColor={tone(kit, 'accent')} paddingLeft={1} paddingRight={1}>
        <text wrapMode="none" fg={context.theme.background.base}>{props.label}</text>
      </box>
    );
    const releases = [
      context.ui.slot({
        replace: 'sidebar.content',
        render: () => (
          <Switch>
            <Match when={variant() === 0}><VariantA kit={kit} /></Match>
            <Match when={variant() === 1}><VariantB kit={kit} /></Match>
            <Match when={variant() === 2}><VariantC kit={kit} /></Match>
            <Match when={variant() === 3}><VariantD kit={kit} /></Match>
          </Switch>
        ),
      }),
      context.ui.slot({
        replace: 'sidebar.footer',
        render: () => (
          <box gap={1}>
            <box flexDirection="row" gap={1}>
              <Button label="<" run={() => go(-1)} />
              <text fg={tone(kit, 'base')}><b>{`${VARIANTS[variant()]} (${NAMES[variant()]})`}</b></text>
              <Button label=">" run={() => go(1)} />
            </box>
            <box flexDirection="row" gap={1}>
              <Button label={motion() ? 'motion on' : 'motion off'} run={() => setMotion(!motion())} />
              <Button label="fold" run={() => setFolded(folded().length > 0 ? [] : IDS)} />
              <Button label={`${kit.percent()}%`} run={kit.nextPercent} />
            </box>
          </box>
        ),
      }),
    ];
    // The sidebar shows only in a session. An empty session needs no model.
    void context.client.session.create({}).then((session: any) => {
      context.ui.router.navigate({ type: 'session', sessionID: session.id });
    });
    return () => {
      for (const release of releases) release();
    };
  },
});
