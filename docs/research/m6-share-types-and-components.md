# How one Plugin gives types and components to a different Plugin

<!-- cspell:ignore anomalyco cortexkit cyberlangke srcg -->

Question: in which ways can the Plugin of an author get the types, the register function, and the shared parts of this Plugin? Ticket: [How can one Plugin give types and components to a different Plugin?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/177).

In this file, "our Plugin" is opencode-status-sidebar, and "the author's Plugin" is an opencode Plugin that adds an External Sidebar plugin.

## Result

A copied or imported shared part draws correctly. It does not see the Solid context of our Sidebar, because each copy makes its own context object. 3 ways solve this:

1. The 2 Plugins keep the context object on `globalThis`, with a `Symbol.for` key.
2. The author's Plugin puts its copy into its own provider, with the theme and the clock that `create` gets.
3. Our Plugin gives its components as values in the input of `create`.

The 3 ways drew and continued after a hot reload of each Plugin, in opencode 2.5.1 and 2.6.7. The types reach the author best as `.d.ts` files.

| Question                                                      | Verdict                                                                                                    |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Can the author's Plugin use code from an npm package of ours? | YES, as a copy in its `dist/` or as a dependency at run time. The code must use the host ids.              |
| Does a copy see the context of our Sidebar?                   | NO with the current `src/parts/context.ts`. YES with one context object on `globalThis`.                   |
| Can our Plugin give components as values?                     | YES. The author's Plugin must read them in `create`. A component that it keeps fails after our hot reload. |
| How do the types reach the author?                            | `.d.ts` files. `.ts` source gives errors in the author's type check.                                       |
| Do other Plugins do this?                                     | YES. One library ships source that each Plugin copies. A different project copies a registry file.         |

## Sources and versions

| Source                              | Version                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| `anomalyco/opencode`                | Tags `v2.5.1` (`d98c6c1`, the minimum version) and `v2.6.7` (`e78283a`, the newest on 2026-12-23) |
| OpenTUI in opencode                 | `0.9.13` in `v2.5.1`, `0.9.18` in `v2.6.7` (root `package.json`)                                  |
| `@cortexkit/opencode-sidebar`       | npm `0.3.0`                                                                                       |
| `opencode2-pr-sidebar`              | npm `0.5.0`                                                                                       |
| `cortexkit/aft`                     | commit `a1f4e56`                                                                                  |
| `1cyberlangke1/my-opencode-toolkit` | commit `9b1d448`                                                                                  |
| This repo                           | `develop` at `463ce8d`                                                                            |

The loader files `packages/tui/src/plugin/context.tsx`, `packages/plugin/src/runtime.ts`, and `packages/plugin/src/source.bun.ts` are the same in the 2 opencode tags.

### The throwaway run

The run used the 2 released Linux binaries, `--standalone`, tmux, and temporary HOME and XDG folders. It sent no prompt to a model.

- The host Plugin drew the real `Sidebar` of this repo with the entries of a registry on `globalThis`.
- The author's Plugin registered 7 Sidebar plugins. Each one drew the real `ListRow` with a moving mark, but got `ListRow` in a different way.
- Each Plugin had its own copy of `src/`. One more copy, `srcg/`, had only one change, in `parts/context.ts`: the context object is on `globalThis`.
- The build used the Solid transform and `scripts/rewrite-imports.ts` of this repo.

The 2 opencode versions gave the same results in each case. In the table, "npm" is an install of the 2 Plugins from `file:*.tgz` by the opencode installer. The ticket [How must a TUI Plugin package for an npm install?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/23) shows that a registry install uses the same code.

| #   | How the author's Plugin gets `ListRow`                       | Local folder | npm   | After a reload of our Plugin | After a reload of the author's Plugin |
| --- | ------------------------------------------------------------ | ------------ | ----- | ---------------------------- | ------------------------------------- |
| 1   | A copy, with the current `context.ts`                        | Error        | Error | Error                        | Error                                 |
| 2   | A copy, in the author's own `PartsProvider`                  | Draws        | Draws | Draws                        | Draws                                 |
| 3   | A copy, with the context object on `globalThis`              | Draws        | Draws | Draws                        | Draws                                 |
| 4   | A prebuilt package in `dependencies`, with the context of #3 | Draws        | Draws | Draws                        | Draws                                 |
| 5   | A component in the input of `create`                         | Draws        | Draws | Draws, from the new version  | Draws                                 |
| 6   | A component that `render` reads from the registry            | Draws        | Draws | Draws, from the new version  | Draws                                 |
| 7   | A component that the author's Plugin keeps in a variable     | Draws        | Draws | Error                        | Draws                                 |

Each error was `A shared part must be inside the Sidebar.` The error boundary of the Sidebar caught it, and the other Sidebar plugins continued.

I did the hot reload with local folders. opencode does not watch the files of an npm install for a hot reload.

## 1. Code from an npm package of ours

The author's Plugin can use our code in 2 ways:

- **A copy in `dist/`.** Cases 2 and 3 drew from built files.
- **A dependency at run time.** Case 4 imported `proto-kit/list-row` with a bare import. The opencode installer put `proto-kit` next to the author's Plugin. The bare import then found it.

The 2 ways need the same conditions:

- The shipped JavaScript already went through the Solid transform, and it imports the host packages as `opentui:runtime-module:<id>`. This form binds the code to the one Solid and the one OpenTUI of the host.
- The package does not need its own `solid-js` or `@opentui/*`. When it lists them, they must be optional peers. Else the installer downloads about 80 MB that nothing loads, as the ticket about the npm install shows.
- The package does not bring its own `@opencode/plugin` or `effect`. opencode refuses to load these from the `node_modules` of a Plugin (`packages/plugin/src/runtime.ts`, `createForeignPackageFilter`).

I did not run TSX source as a run-time dependency. The ticket about the npm install shows that a TSX entry in `node_modules` does not draw. The README of `@cortexkit/opencode-sidebar@0.3.0` gives the same rule for a library: "Do not load the TSX directly from `node_modules`".

The current build of this repo does not make a copy of a package. `scripts/rewrite-imports.ts` leaves an import such as `proto-kit/list-row` as it is. Thus the current build gives the run-time dependency. A copy needs a bundler or one more build step.

A copy and a dependency have the same version problem. The author's Plugin contains the version of our shared parts from its own install, not the version that the user has.

### Export names in our package

- We can add an export such as `./sdk` for the author. opencode does not read this name.
- opencode reads `./server`, `./tui`, `./rpc`, and `./gui-experimental`, so we must not use these names for the author's code (`packages/plugin/src/host.ts:69-71` at `v2.6.7`, `:57-61` at `v2.5.1`).
- opencode reads `.` as the server part when a package has no `./server`. Our package has `./server`, so `.` is safe for us. In a separate package that is not a Plugin, all names are free. An author's Plugin with only a TUI part must not export `.`, because opencode then uses it as a server part.

## 2. The Solid context

`createContext` makes a new object at each call. opencode gives each Plugin its own module instances, as [Can a third-party Plugin register its own Section?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/21) shows. Thus the copy calls `useContext` with its own object, finds no provider, and `useParts` throws (case 1). The same is true for `TitleRoomContext` in `src/parts/title-room.ts`, because it uses the same pattern. I did not run a copied `Tally`.

The Solid owner tree is not the problem. The 2 Plugins use the same Solid of the host, so a context value goes through the border between them when the 2 sides have the same context object.

| Way                                        | What the 2 Plugins share            | Good                                                                                  | Bad                                                                                              |
| ------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Context object on `globalThis` (case 3)    | The shape of `Parts`, below one key | The author writes `<ListRow … />` with no more code. It continues after a hot reload. | `Parts` is then a public contract. The key needs a version.                                      |
| Own provider (case 2)                      | The shape of `Parts`, in the input  | No second global object.                                                              | Each author must write the provider, or a helper of ours must do it.                             |
| Components as values (cases 5 and 6)       | The props of each component         | One version of the code draws. The marks always agree with our Sidebar.               | The props are the contract. Without our Plugin, the author has no components.                    |
| Theme and clock as props of each component | The props of each component         | No context.                                                                           | A change to each shared part. I did not run it, because case 2 shows that the values cross over. |

This is the changed line of case 3:

```diff
-const PartsContext = createContext<Parts>();
+const PartsContext = (globalThis[Symbol.for('proto.parts-context.v1')] ??= createContext<Parts>());
```

All moving marks of cases 2 to 7 showed the same glyph in each screen capture. Thus the copies followed the one clock of our Sidebar.

## 3. Components as values, and hot reload

A component is a function, and the author's Plugin can call it. Two rules keep it correct:

**The author's Plugin must not keep a component from our Plugin.** After a reload of our Plugin, `ListRow` of the old version still reads the old context object. The new Sidebar provides the new object, so the old `ListRow` throws (case 7). A reload of our Plugin creates the Sidebar again, and the Sidebar then calls each `create` again. Thus a component from the input of `create` is always from the current version (case 5).

**The author's Plugin must remove its entry before it adds the new one.** The `Sidebar` uses the `id` as the key, and it calls `create` one time for each `id` (`src/sidebar/sidebar.tsx:33`, `:46`, `:118`).

| Cleanup of the author's Plugin | After its reload                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| Removes the entry              | The new version draws.                                                                       |
| Does not remove the entry      | The new entry replaces the old one, but the old content stays. Its values stopped (`B1 17`). |

opencode calls the cleanup before the new `setup` (`packages/tui/src/plugin/context.tsx:447-463`), so a register function that returns its own remove function is sufficient. As an alternative, our Plugin can compare the entry object, and not only the `id`.

A third point is about the registry. When the registry is a Solid store, `setStore` merges a new plain object into the old object. In the first run, a kept reference to the object with the components therefore gave the new components, and this hid the error of case 7. A contract must not depend on this effect.

opencode reloads only the changed Plugin when the list of Plugins stays the same (`context.tsx:421-440`). It follows only local files, and stops at `node_modules` (`packages/plugin/src/source.bun.ts:16`). Thus an author who changes our package in `node_modules` must start opencode again.

## 4. How the types reach the author

I made the `.d.ts` files for `SidebarPlugin`, `Parts`, `ListRow`, and `Mark` from `src/` with TypeScript 7.1.2. Then I compiled a small author file against each form. The file also had a wrong `mark`, and the test expected an error for it.

| Form                 | Result in the author's project                                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.d.ts` files        | No error with `nodenext` and with `bundler` resolution. Also no error with TypeScript 5.9.3 and 6.0.3 (`nodenext`). The imports in the files end with `.ts`, and TypeScript finds the `.d.ts` files.                  |
| `.ts` source         | Error `TS5097` for each `.ts` import, until the author sets `allowImportingTsExtensions`. Then the next error is a missing `node:util` type. `skipLibCheck` does not help, because these files are not `.d.ts` files. |
| A types-only package | The same files and the same result as `.d.ts`. It holds no register function and no shared part, because these are values. The author then writes the registry access or gets components only through `create`.       |

`import type` leaves no code in the output. Thus the type form does not change the run-time result.

### What our package needs

```json
{
  "exports": {
    "./server": "./dist/server.js",
    "./tui": "./dist/tui.js",
    "./sdk": { "types": "./dist/sdk.d.ts", "import": "./dist/sdk.js" }
  },
  "files": ["dist"]
}
```

The name `./sdk` is an example. The build also needs a second step, because the Solid transform writes no types:

```json
{
  "compilerOptions": {
    "noEmit": false,
    "declaration": true,
    "emitDeclarationOnly": true,
    "rootDir": "src",
    "outDir": "dist"
  },
  "files": ["src/sdk.ts"]
}
```

**The types are larger than necessary now.** `plugin.ts` imports `settings.ts`, which leads to `host.ts` and `rpc.ts`. The result was 25 `.d.ts` files, and 2 of them import `@opencode/plugin`. Without `@opencode/plugin`, these 2 files have errors. `skipLibCheck` hides them. A public type file that does not import `settings.ts` prevents this.

### What the author's project needs

- `devDependencies`: our package, `@opencode/plugin`, `@opentui/core`, `@opentui/solid`, and `solid-js`. The types import these packages.
- `tsconfig.json`:

```json
{
  "compilerOptions": {
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "jsx": "preserve",
    "jsxImportSource": "@opentui/solid",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true
  }
}
```

`"module": "esnext"` with `"moduleResolution": "bundler"` also works. Without `skipLibCheck`, our files had no error, but `effect`, which `@opencode/plugin` uses, had errors in a project with `lib: ["esnext"]` and no Node or DOM types.

When the author's Plugin imports our code at run time, our package goes into `dependencies`. When the build makes a copy, or when the author uses only `import type`, `devDependencies` is correct.

## 5. What other projects do

| Project                                        | What it shares                                                                         | How                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@cortexkit/opencode-sidebar@0.3.0`            | Components for the sidebar. It has no registry.                                        | `exports` gives `types` as `dist/index.d.ts` and `import` as `src/index.tsx`. Each Plugin compiles the TSX into its own output. The components read a Solid context, but `SidebarFrame` of the same copy provides it. Thus it never crosses the border between 2 Plugins. The theme comes in as a prop.                                                              |
| `cortexkit/aft`, a user of that library        | —                                                                                      | [`build-tui.ts`](https://github.com/cortexkit/aft/blob/a1f4e5622d7c11907e1eb7c9414e4940a688e287/packages/opencode-plugin/scripts/build-tui.ts) finds the installed TSX, runs the Solid transform, writes the `opentui:runtime-module:` ids, and puts the copy and its license into the output.                                                                       |
| `my-opencode-toolkit` and `compressed-context` | One sidebar slot for 2 Plugins, with an `id`, a priority, and a `render` for each item | A registry on `globalThis[Symbol.for("my-opencode-sidebar-hub:v1")]`. Each repo has its own copy of [`sidebar-hub.tsx`](https://github.com/1cyberlangke1/my-opencode-toolkit/blob/9b1d4483803959fff113340b3d20b7a2f4319f82/src/tui/sidebar-hub.tsx), and the 2 copies are not equal now. `registerSidebarItem` returns the remove function. It shares no components. |
| `opencode2-pr-sidebar@0.5.0`                   | Nothing                                                                                | A standalone Plugin with a built `dist/tui.js` and optional peers.                                                                                                                                                                                                                                                                                                   |
| `@opencode/plugin` (opencode)                  | Types, `Plugin.define`, and a context                                                  | `exports` gives `.d.ts` and `.js` for each path. `usePlugin()` works in each Plugin because the host provides this one module to all Plugins (`packages/tui/src/plugin/runtime-plugin-support.bun.ts`). Our Plugin has no such function, so it needs `globalThis`.                                                                                                   |

I found no project that gives components as values through a registry.

## What is still unclear

- **Without our Plugin:** cases 2 to 4 have the code of the shared parts, but no theme and no clock. Cases 5 to 7 have no components. The design of this case needs a decision.
- **Different versions:** no run used 2 different versions of `Parts` or of the props. The contract must say which changes keep the version of the key.
- **The registry of npm:** the runs used `file:*.tgz`, not a published package.
- **The Rust TUI:** `packages/cli-rs` at `v2.6.7` says that it does not ship yet, and that it runs TypeScript Plugins in a separate Bun process. I did not test it. The `opentui:runtime-module:` ids and the shared Solid are internal parts of opencode, so each new version needs a test.
