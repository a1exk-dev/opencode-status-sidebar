# Todo states in opencode 2: what a Plugin can see

Question: which todo states can a Plugin see in opencode 2? Ticket: [Which todo states can a Plugin see in opencode 2?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/75).

Earlier research found the source of the list, the `OPENCODE_FLAGS=todo` flag, and the limit of 20 messages: [Which TUI events and data can a Plugin read?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/20). This document does not repeat that work.

## Sources

- Each citation gives `path:line` at tag `v2.5.1` of the repo `anomalyco/opencode`, unless the text names a different tag.
- The newest tag is `v2.6.7` (commit `adc7011`). On 2026-12-21, npm `latest` was `2.6.6`, and GitHub had no release for `v2.6.7`.
- The author compared each cited file at `v2.5.1` and `v2.6.7`. Each claim is true at the 2 tags, unless the text tells a difference.
- "Run" is a scratch run of the npm binaries `2.5.1` and `2.6.6`, with scratch XDG folders and a fake model server. A probe Plugin wrote the values to a log. The section "Runs" gives the details.

## Verdicts

| #   | Question                                           | Verdict                                                                                                                                                               |
| --- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Can a Plugin see that `todowrite` is off?          | PARTLY from the TUI. `client.config.get()` shows the config setting, but not `OPENCODE_FLAGS`. YES with a server part in the same package, which reads the tool list. |
| 2   | Can a Plugin load the older messages?              | YES. `message.sync` does not do it. `client.message.list` with `type: "assistant"` and `limit: 200` does it, and does not change the host store.                      |
| 3   | Which statuses and priorities exist?               | 4 statuses: `pending`, `in_progress`, `completed`, `cancelled`. No priority.                                                                                          |
| 4   | Does the list of a subagent stay separate?         | YES. Each session has its own messages. The host does not draw the sidebar in the session of a subagent.                                                              |
| 5   | Is the flag still necessary in the newest release? | YES, at `v2.6.7`.                                                                                                                                                     |

## 1. Is `todowrite` off?

### How opencode sets the flag

- The tool registers only when the `todo` flag is on (`packages/core/src/tool/plugin/todo.ts:47-52`).
- The sequence of priority is `OPENCODE_FLAGS`, then `experimental.todo` in the config, then off (`packages/core/src/flag/resolve.ts:24-64`).
- `OPENCODE_FLAGS=all` and `experimental.all_flags` do not turn on `todo`, because `todo` is in `optInOnly` (`packages/schema/src/config/flag.ts:56`, `resolve.ts:55-57`).
- The config value comes from one document only: the document with the highest priority that sets `experimental` (`resolve.ts:46-48`). A project `experimental` block without `todo` hides a global `experimental.todo: true`.
- The server process reads `OPENCODE_FLAGS` (`resolve.ts:17-19`). By default the TUI connects to a background server, which gets its environment when it starts (`packages/client/src/service-contender.ts:28`).
- When the flag changes, the server builds its tool list again (`packages/core/src/tool.ts:609-612`). The author did not run this case.

### What a Plugin can read

| Method                                         | Result                                                                                                                                                                              | Evidence                                                                                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context.client.experimental.flag.get()`       | No help. The server sends only the flags in `ConfigFlag.ui`, and `todo` is not in that list. The API text says "Flags not listed are off", but `todo` is absent also when it is on. | `packages/server/src/handlers/flag.ts:15-17`, `packages/schema/src/config/flag.ts:54`, run at the 2 versions                                                                    |
| `context.client.config.get()`                  | Shows `experimental.todo` when a config document sets it. Shows nothing for `OPENCODE_FLAGS`. The `config.updated` event tells when to read again.                                  | `packages/protocol/src/groups/config.ts:9-22`, `packages/schema/src/config.ts:158-159`. The config setting: run at 2.6.6. The missing `OPENCODE_FLAGS`: run at 2.5.1 and 2.6.6. |
| `process.env.OPENCODE_FLAGS` in the TUI        | Not reliable. The run gave a TUI with `OPENCODE_FLAGS=todo` a server that started without it. The TUI showed `todo`, and the model got no `todowrite` tool.                         | Run at 2.6.6                                                                                                                                                                    |
| A tool list in the TUI API                     | Does not exist. `context.data` and the HTTP API have no tool list.                                                                                                                  | `packages/plugin/src/tui/context.ts:64-145`, `packages/protocol/src/groups/`                                                                                                    |
| A server part in the same package, with an RPC | Works. The server part calls `ctx.tool.list()`. The TUI part calls the RPC with `context.client.rpc(...)`.                                                                          | `packages/plugin/src/promise/tool.ts:87`, `services/site/src/docs/content/build/plugins/rpc.mdx`, run at the 2 versions                                                         |
| A `todowrite` call in the messages             | Proves that the tool was on at that time only.                                                                                                                                      | Run                                                                                                                                                                             |

The RPC result in the run was `has: false` without the flag and `has: true` with the flag, at 2.5.1 and at 2.6.6.

The server part has a cost for the package. Today the package has only a TUI part. In the run, the config `opencode.json` named the package with the 2 parts, and the TUI loaded its TUI part from there.

`ctx.tool.list()` gives the tools before the permission filter. An agent with a `deny` permission for `todowrite` does not get the tool (`packages/core/src/tool.ts`, `isActionDenied` in `snapshot`). The built-in `explore` subagent denies `*` and does not allow `todowrite` (`packages/core/src/plugin/agent.ts:81-92`). `context.data.location.agent.list()` gives the permissions of each agent.

### Which empty states look different

| State                         | What a Plugin sees                                                                                                |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The agent cleared the list    | The last completed `todowrite` call has `todos: []`. The tool accepts an empty list (`todo.ts:20-22`, `:30`).     |
| The session has no call       | No `todowrite` call after a read of the full history.                                                             |
| The TUI did not load the call | No `todowrite` call in the store, and older messages exist on the server.                                         |
| The tool is off               | Only the methods in the table above show this state. A list from an earlier time stays in the messages.           |
| All items are done            | Each item has the status `completed` or `cancelled`. opencode has no separate state and does not remove the list. |

## 2. The older messages of a resumed session

### Methods

| Method                                                                             | Loads the older messages?                                                                          | In the type of `Plugin.Context`? | Effect on the host                                  |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------- |
| `data.session.message.sync(id)`                                                    | No. It reads the newest 20 messages. After a complete read it does nothing until `invalidate(id)`. | Yes                              | None that helps                                     |
| `client.message.list({ sessionID, type: "assistant", limit: 200, order: "desc" })` | Yes, a maximum of 200 for each call. `cursor.next` gives the next page.                            | Yes                              | None. The store kept 20 messages in the run.        |
| `client.session.context({ sessionID })`                                            | Yes, from the last compaction. One call, with no page limit.                                       | Yes                              | None                                                |
| `data.session.message.loadMore(id)`                                                | Yes, 20 more messages for each call.                                                               | No                               | Adds messages to the transcript of the host         |
| `data.session.message.loadMore(id, { all: true })`                                 | Yes, the full history, in pages of 200.                                                            | No                               | Puts the full history in the transcript of the host |

Sources:

- `sync`: `packages/client/src/solid/data.ts:95`, `:2164-2181`, and `:295-298` for the skip.
- `loadMore` and `more`: `data.ts:2244-2316`. At `v2.6.7` the same code starts at line 2248.
- The query of `message.list`: `packages/protocol/src/groups/message.ts:23-42`. The maximum `limit` is 200. The server filters by type before it makes the pages.
- `session.context`: `packages/protocol/src/groups/session.ts:626-636`.
- The type of `Plugin.Context`: `packages/plugin/src/tui/context.ts:84-89`. The installed `@opencode/plugin` 2.6.4 also has no `loadMore`. The host gives a Plugin its own data object without a wrapper (`packages/tui/src/plugin/api.tsx:185`), so the function exists at run time.

This call finds the last list with one request in most sessions:

```ts
const page = await context.client.message.list({
  sessionID,
  type: 'assistant',
  limit: 200,
  order: 'desc',
});
```

### Cost in the runs

| Session                                         | `message.list`, 200 assistant messages | `session.context`   |
| ----------------------------------------------- | -------------------------------------- | ------------------- |
| 2.6.6, 47 messages, short text                  | 17 messages, 8 KB, 40 ms               | 47 messages, 20 ms  |
| 2.5.1, 461 messages, 8 KB of text in each reply | 155 messages, 1.3 MB, 59 ms            | 461 messages, 41 ms |

- The times are one measurement each, on a local server. They include the JSON parse in the TUI.
- The size grows with the text and the tool results. The API has no filter by tool name and no option that omits the tool results (`message.ts:23-42`). The author did not measure a real session with large tool results.
- A smaller first page costs less. `cursor.next` then gives the next page. The Plugin can stop at the first `todowrite` call that it finds.

### Facts that a Plugin must handle

- `cursor.next` exists for each page that has 1 or more messages (`packages/server/src/handlers/message.ts:52-62`). Thus `cursor.next` and `more(id)` do not prove that older messages exist. A page that is shorter than `limit` is the last page. In the run, `more(id)` was `true` for a session of 10 messages.
- The store grows also without the Plugin. The host calls `loadMore` when the user scrolls up or goes to the first message (`packages/tui/src/routes/session/index.tsx:481-490`, `:1188`). After `loadMore` with `all: true`, the built-in todo list came back in the run.
- The revert boundary `data.session.get(id)?.revert?.messageID` also applies to messages that the client call returns. When the boundary is not in the page, a simple index search fails.
- `session.context` does not give a `todowrite` call from before the last compaction. The source text says "all messages after the last compaction". The author did not run a session with a complete compaction.
- A fork copies the complete assistant messages into the new session with new IDs (`packages/core/src/session/projector.ts:228-255`). Thus a fork starts with the list of its parent. This claim comes from the source only.

## 3. Statuses and priorities

- An item has 2 fields: `content` and `status` (`packages/core/src/tool/plugin/todo.ts:12-17`). An item has no ID and no priority.
- The statuses are `pending`, `in_progress`, `completed`, and `cancelled` (`todo.ts:14`).
- Nothing limits the number of `in_progress` items. The tool summary lists each of them (`todo.ts:38-39`).
- The tool does not reject extra fields. In the run, the model sent `priority: "high"`. The raw `state.input` kept it. In the JSON output of `opencode run`, the checked `todos` in the metadata had only `content` and `status`. The tool description does not ask for a priority (`packages/core/src/tool/todowrite.txt`), so a Plugin cannot expect one.
- The built-in code reads `state.input.todos` and changes an unknown status to `pending` (`packages/tui/src/util/todo.ts:17-23`, `:42`).
- Each call replaces the full list (`todowrite.txt`).
- The built-in marks are `[ ]`, `[•]`, `[✓]`, and `[-]` (`util/todo.ts:25-30`).

## 4. The list of a subagent

- The `subagent` tool makes a new session with `parentID` (`packages/core/src/tool/plugin/subagent.ts:140-150`). The messages of that session are separate.
- In the run, the parent and the subagent each called `todowrite`. The parent list did not change. The subagent list was only in the messages of the subagent session.
- A Plugin can read the subagent list from the parent session. `data.session.family(id)` gives the session IDs. `data.session.message.sync(childID)` loads the newest 20 messages of the subagent session. This worked in the runs at the 2 versions.
- The `general` subagent gets `todowrite` when the flag is on. The `explore` subagent does not get it, because of its permissions.
- The host does not draw the sidebar in a session that has a `parentID`. `sidebarVisible` returns `false` before it reads the sidebar toggle (`packages/tui/src/component/session-frame.tsx:109-113`, `v2.6.7` `:110-114`). In the run at 2.6.6, the session of the subagent had a `todowrite` call, and the screen showed no sidebar.

## 5. The flag in the newest release

- At `v2.6.7`, `todo` is still in the flag list and in `optInOnly` (`v2.6.7` `packages/schema/src/config/flag.ts:11`, `:69-70`).
- `packages/core/src/tool/plugin/todo.ts` and `packages/core/src/flag/resolve.ts` are identical at the 2 tags.
- The docs at `v2.6.7` say: "Set `todo` to `true` to give agents a `todowrite` tool for tracking multi-step work. Defaults to `false`." (`v2.6.7` `services/site/src/docs/content/config.mdx:650`).
- In the runs at 2.5.1 and 2.6.6, the model got no `todowrite` tool without the flag, or the server tool list did not have it.

A user turns on the tool in `opencode.json`. This way also applies to the background server:

```json
{ "experimental": { "todo": true } }
```

## Options for the later tickets

These options are facts about what is possible. This document selects none of them.

- To show "the tool is off": read `config.get()` only, and accept a wrong result for users of `OPENCODE_FLAGS`. As an alternative, add a server part with an RPC. As a third option, show one text for the 2 states.
- To get the list after a resume: call `client.message.list` one time when the store has no `todowrite` call. As an alternative, use the untyped `loadMore`, which changes the transcript of the host. As a third option, keep the limit of the built-in list.

## Runs

- Binaries: `@opencode/cli-linux-x64` 2.5.1 and 2.6.6 from npm. No binary of 2.6.7 was in the run.
- 2.6.6, 47 messages: `experimental.todo: true` in `opencode.json`, one `todowrite` call at the start, one subagent with its own `todowrite` call, then 12 turns.
- 2.5.1, 461 messages: `OPENCODE_FLAGS=todo` in the environment, the same start, then 150 turns with 8 KB of text in each reply.
- 2.6.6, server without the flag and TUI with `OPENCODE_FLAGS=todo`.
- 2.5.1 and 2.6.6, a package with a server part and a TUI part, with and without the flag.
- 2.6.6, the TUI opened on the session of the subagent.

This log of the 2.5.1 run shows the store before and after each call. The first number is the count of messages. The text is shorter than the original:

```text
config            [["document",null],["directory",null]]
flags             {"full_codemode":false,"mcp_apps":false,"env_secrets":false}
before            [20, []]
afterSync         [20, []]
client200assistant [155, 59 ms, 1320979 characters, last call found]
storeAfterClient  20
loadMore          [40, []]
loadMoreAll       [461, last call found]
```

## Not verified

- The behavior of a 2.6.7 binary. The cited code is the same at `v2.6.6` and `v2.6.7`.
- A change of `experimental.todo` while the server runs.
- The todo list after a complete compaction, after a fork, and after a revert.
- The cost for a real session with large tool results, and for a remote server.
- The sidebar in the session of a subagent at 2.5.1. The source line is the same, but the run used 2.6.6.
