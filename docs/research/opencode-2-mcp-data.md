<!-- cspell:ignore codemode ctui -->

# Which MCP server data a Plugin can read in opencode 2

This document tells which MCP data a TUI Plugin can read, and how it can see a running MCP tool call. It gives facts and options, and it makes no design decision.

## Sources and method

- `S` = opencode source at tag `v2.5.1`, the minimum version. Each citation is `path:line` below `packages/`.
- I compared each cited file with tag `v2.6.7`, the newest 2.x tag on 2026-12-21. The cited behavior is the same. The table at the end gives the lines that moved.
- `R` = a run with the released binaries of 2.5.1 and 2.6.6, in scratch XDG folders. It used fake MCP servers, a fake model, and a probe Plugin with a TUI part and a server part.
- I found no released binary of 2.6.7. The MCP, Code Mode tool, client data, and Plugin API files that I compared between `v2.6.6` and `v2.6.7` have no difference.

## Verdicts

| Question                           | Verdict                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| States of a server                 | POSSIBLE, reactive. There are 5 states: `connected`, `pending`, `disabled`, `failed`, `needs_auth`.   |
| Error text of a failed server      | POSSIBLE. `failed` and `needs_auth` have a required `error` string.                                   |
| Tool count of each server          | NOT POSSIBLE from the TUI data or a client endpoint. POSSIBLE with a server part in the package.      |
| Config source: user or project     | NOT in the server data. POSSIBLE, derived from `client.config.get`. That response also holds secrets. |
| A tool call to a server is running | POSSIBLE, reactive. By default the call is a row inside an `execute` tool call.                       |
| Tool name to server                | POSSIBLE for the default path. Ambiguous in some cases for direct tools.                              |
| Connect and disconnect             | POSSIBLE through `client.experimental.mcp`.                                                           |
| Authenticate                       | POSSIBLE by source through `client.integration.oauth`. I did not run a sign-in.                       |

## Server states

`data.location.mcp.server.list(location)` gives this shape (S `schema/src/mcp.ts:81-128`, `plugin/src/tui/context.ts:137`):

```ts
type McpServer = {
  name: string; // the name in the config, not normalized
  status:
    | { status: 'connected' }
    | { status: 'pending' }
    | { status: 'disabled' }
    | { status: 'failed'; error: string }
    | { status: 'needs_auth'; error: string };
  title?: string; // serverInfo.title, only while connected
  integrationID?: string; // only a remote server that can sign in
};
```

| State        | When                                                                                                                                                               | Error text in the run (R)                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `connected`  | A live connection exists (S `core/src/mcp/index.ts:155-156`).                                                                                                      | none                                                                                                                             |
| `pending`    | The connection starts, or it has no result yet (S `core/src/mcp/lifecycle.ts:186-190`).                                                                            | none                                                                                                                             |
| `disabled`   | The config has `disabled: true`, or a client disconnected the server (S `core/src/mcp/index.ts:1111-1114`, `:1366-1376`). The data does not tell which of the two. | none                                                                                                                             |
| `failed`     | The connection failed or dropped (S `core/src/mcp/index.ts:811-822`, `:953-981`).                                                                                  | `Connection closed: MCP server process exited with code 3: boom on start` and `NotFound: ChildProcess.spawn (/no/such/command )` |
| `needs_auth` | The server refused the credentials (S `core/src/mcp/client.ts:1116-1121`).                                                                                         | `Unauthorized`                                                                                                                   |

More facts:

- The server sorts the list by name (S `core/src/mcp/index.ts:1340-1351`).
- The error text can hold the stderr text of the server process (R: `boom on start`). It has no length limit in the schema. A narrow row needs truncation.
- `failed` is not final. When the model starts a step, opencode can try a failed server again, a maximum of 6 times for a server that never connected (S `core/src/mcp/resilience.ts:35-43`, `core/src/mcp/index.ts:1400-1407`). It does not retry a missing command or a URL that answers 404 (S `core/src/mcp/index.ts:957-971`). In the run, the row changed from `failed` to `pending` to `failed` in about 0.2 seconds.
- A server whose connection dropped shows `failed`, but its tools stay available. The next call connects it again (S `core/src/mcp/index.ts:810-822`, `core/src/mcp/lifecycle.ts:204-207`).
- The host already shows a toast when a server gets the state `failed` or `needs_auth` (S `tui/src/app.tsx:584-611`).
- The host sidebar shows the states as "Connected", "Connecting", "Error", "Disabled", and "Sign in" (S `tui/src/feature-plugins/sidebar/mcp.tsx:78-84`).
- The command `mcp.list` opens the host dialog for MCP servers (S `tui/src/app.tsx:996-1002`).
- A client-hosted MCP server, for example `tui` of the experiment `client-mcp`, has tools but no row in the list (S `core/src/mcp/index.ts:158-160`, `tui/src/context/client-mcp.tsx:11-14`).

The list changes on `mcp.status.changed` (S `client/src/solid/data.ts:1646-1651`). The event `mcp.tools.changed` exists on the server, but the server event list for clients does not hold it (S `schema/src/event-manifest.ts:86-88`). It did not arrive in the run.

## Tool count

The server data has no tool count and no tool names (S `schema/src/mcp.ts:120-128`). The protocol has no endpoint that lists tools: `protocol/src/groups/mcp.ts` gives servers, resources, and actions, and no other group has a tool list.

| Option                                        | Result                                                                                                                                                                                                                                                                                                                                      | Limits                                                                                                                                                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A server part in the same package             | `ctx.tool.list()` gives each registered tool with `id`, `name`, and `options.namespace` (S `plugin/src/promise/tool.ts:86-87`). In the run it gave 2 tools for each connected fake server. A server part can send the count to the TUI part through an RPC (S `services/site/src/docs/content/build/plugins/rpc.mdx`, below the repo root). | The package now has only the export `./tui`. A package with a server part loads from `opencode.json`, not from `cli.json` (S `services/site/src/docs/content/build/plugins/index.mdx`, section "Load"). I did not run the RPC step. |
| Count the tools that the model already called | Works with the TUI data only.                                                                                                                                                                                                                                                                                                               | It counts used tools, not offered tools.                                                                                                                                                                                            |
| Show no count                                 | No work.                                                                                                                                                                                                                                                                                                                                    | None.                                                                                                                                                                                                                               |

`ctx.tool.list()` also gives built-in tools with a namespace, for example `opencode`, `automation`, and `browser` (R). Match the namespace with the normalized name of each server.

A dropped server keeps its last tools, so the count of a `failed` server can be more than 0 (S `core/src/mcp/index.ts:1057-1059`).

## Config source

The server data does not name the config file. `client.config.get({ location })` gives all config documents, from the lowest to the highest priority (S `protocol/src/groups/config.ts:9-22`). Each document has an optional `path` and its `info.mcp.servers` (S `schema/src/config.ts:142-146`).

To find the source, take the last document that has the server name. opencode uses the same rule (S `core/src/config/plugin/mcp.ts:46-51`). In the run, the user file and the project file had a server `both`. The user file disabled it, and the project file did not. The server was `connected`, as the rule predicts.

Limits:

- CAUTION: Read only the key names and the path. The response holds the full config, and it can show secrets in `environment` and `headers`. In the run, a dummy secret in `environment` was readable.
- A document gives a path, not the word "user" or "project". The Plugin must compare the path with the project folder.
- `path` can be absent, for example for config text from an environment variable (S `core/src/config.ts:329`).
- A server that a client or a server plugin added at runtime is in no document (S `core/src/mcp/index.ts:1307-1318`).
- The Plugin data type has no `config` collection (S `plugin/src/tui/context.ts:124-144`). The Plugin must call the client, and call it again on `config.updated`.

## Running tool calls

### Default path: a row inside `execute`

An MCP server uses Code Mode by default (S `schema/src/mcp.ts:34-36`, `core/src/tool/mcp.ts:93-98`). The model then calls one tool with the name `execute`, and the script in it calls the MCP tools. The tool part in the message thus has the name `execute`, not the name of the MCP tool.

The part gives the inner calls in `state.metadata.toolCalls` (S `core/src/codemode/tool.ts:58-64`). This is the data from the run while 2 calls ran at the same time:

```json
{
  "name": "execute",
  "status": "running",
  "calls": [
    { "tool": "my_docs_server.slow_tool", "status": "running" },
    { "tool": "my_docs_server.resolve_library_id", "status": "running" }
  ]
}
```

- The status of a row is `running`, `completed`, `error`, or `interrupted`.
- The data is reactive. The event `session.tool.progress` replaces the metadata (S `client/src/solid/data.ts:1279-1283`), and `data.session.message.list` shows it (R).
- opencode sends the rows at most each 100 ms, so a very short call can go directly to `completed` (S `core/src/codemode/tool.ts:697-707`).
- Also examine `state.status` of the `execute` part. A failed or interrupted `execute` call keeps its last rows, so a row can stay `running` after the part ends (S `core/src/codemode/tool.ts:835-838`). I read this in the source, and I did not run it.
- A row starts before the permission check. A call that waits for a permission is also `running` (S `core/src/codemode/tool.ts:1139-1142`, `core/src/tool/mcp.ts:103-111`).
- With the flag `full_codemode`, a long script can move to the background, and its `execute` call then ends (S `core/src/codemode/job.ts:38`, `:262`). I did not verify what the rows show after that.

### Second path: a direct tool

A server with `codemode: false` gives its tools directly to the model. opencode sets this value for some known servers (S `core/src/plugin/mcp-codemode-defaults.ts`). opencode also uses direct tools when the permissions deny `execute` (S `core/src/tool.ts:622-623`, `:912-913`).

The tool part then has the name `<server>_<tool>`, for example `direct_srv_slow_tool`, and its own `state.status`: `streaming`, `running`, `completed`, or `error` (S `schema/src/session-message.ts:136-171`, R).

### Tool name to server

opencode replaces each character that is not a letter, a digit, `_`, or `-` with `_` (S `core/src/tool/runtime.ts:377-382`, `core/src/tool/mcp.ts:28-30`). This function gives the same result:

```ts
const namespace = (server: string) => server.replace(/[^a-zA-Z0-9_-]/g, '_');
```

| Path             | Name                       | Rule                                                                                                   | Ambiguous when                                                                                                                                             |
| ---------------- | -------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inside `execute` | `my_docs_server.slow_tool` | The text before the first dot is the normalized server name (S `core/src/codemode/tool.ts:1411-1415`). | Two server names have the same normalized form, for example `my docs` and `my.docs`. A server has the name of a built-in namespace, for example `browser`. |
| Direct           | `direct_srv_slow_tool`     | A server matches when the name starts with its normalized name and `_`.                                | The 2 cases above. Also, server `a` with tool `b_c` and server `a_b` with tool `c` give the same name. The longest match is a guess.                       |

The original server name is not in the part. Normalize each name of the server list, and compare it with the namespace. A server part has the exact namespace of each call in the hooks `execute.before` and `execute.after` (S `plugin/src/promise/tool.ts:47-81`, R).

### Scope of the data

- The rows are in the messages of one session. A call of a subagent is in the session of the subagent. `data.session.family` gives those session IDs, and the Plugin must `sync` the messages of each session. I did not run this case.
- No server state tells that a call runs. There is no "busy" state in the server data.

## Actions through the client

This section is only for information. `context.client` is the full opencode client (S `plugin/src/tui/context.ts:557`).

| Action      | Call                                                                                                               | Notes                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Connect     | `client.experimental.mcp.connect({ server, location })`                                                            | It overrides `disabled` until a restart (S `protocol/src/groups/mcp.ts:77-90`). It worked for a disabled server (R).                                                                                               |
| Disconnect  | `client.experimental.mcp.disconnect({ server, location })`                                                         | The state changes to `disabled` (S `protocol/src/groups/mcp.ts:93-106`, R).                                                                                                                                        |
| Add, remove | `client.experimental.mcp.add`, `.remove`                                                                           | Runtime only (S `protocol/src/groups/mcp.ts:43-74`). I did not run them.                                                                                                                                           |
| Sign in     | `client.integration.oauth.connect({ integrationID, methodID, location })`, then `oauth.status` or `oauth.complete` | The server row gives `integrationID`. `data.location.integration.list` gives the method (R). After the sign-in, opencode connects the server again (S `core/src/mcp/index.ts:1286-1306`). I did not run a sign-in. |

- An unknown server name gives the error `McpServerNotFoundError` (R).
- `client.mcp.connect` and `client.mcp.disconnect` are deprecated aliases (S `client/src/promise/generated/client.ts:3365-3374`).

## Comparison with claude-tui

`claude-tui` derives the state from the live tool names and from a timer (`ctui/hooks/mcp.ts` in the `claude-tui` repo). These are the differences in the data:

| Item       | claude-tui                                    | opencode 2                               |
| ---------- | --------------------------------------------- | ---------------------------------------- |
| State      | Derived. "Down" is a guess after a timeout.   | Given by the server, with an error text. |
| Tool count | Given by the tool list.                       | Not in the TUI data.                     |
| Source     | Config files, plugin names, and tool runs.    | Derived from `client.config.get`.        |
| Busy       | A counter of calls in flight for each server. | Derived from the message parts.          |

## Not verified

- A run on 2.6.7. No released binary exists. I compared only the source.
- A complete OAuth sign-in from a Plugin.
- The RPC from a server part to a TUI part with the tool count.
- The rows of a script that moved to the background with `full_codemode`.
- A running MCP call in the session of a subagent.
- The state `failed` after a connection that worked and then dropped. The facts come from the source only.

## Lines that moved in v2.6.7

| File below `packages/`                                   | v2.5.1 | v2.6.7 |
| -------------------------------------------------------- | ------ | ------ |
| `client/src/solid/data.ts`, `mcp.status.changed`         | 1646   | 1650   |
| `client/src/solid/data.ts`, `session.tool.progress`      | 1279   | 1281   |
| `core/src/mcp/index.ts`, `servers`                       | 1340   | 1356   |
| `core/src/mcp/index.ts`, `disconnect`                    | 1366   | 1382   |
| `core/src/mcp/index.ts`, `awaitStartup`                  | 1400   | 1416   |
| `core/src/tool/runtime.ts`, `normalizedName`             | 377    | 403    |
| `core/src/codemode/tool.ts`, `ExecuteCall`               | 58     | 57     |
| `core/src/codemode/tool.ts`, `tool.before`               | 1139   | 1169   |
| `core/src/codemode/tool.ts`, `qualifiedName`             | 1411   | 1477   |
| `schema/src/event-manifest.ts`, `McpEvent.StatusChanged` | 86     | 88     |
| `tui/src/app.tsx`, MCP toast                             | 586    | 579    |

The files `schema/src/mcp-event.ts`, `protocol/src/groups/mcp.ts`, `protocol/src/groups/config.ts`, `core/src/config/plugin/mcp.ts`, `core/src/mcp/lifecycle.ts`, `plugin/src/tui/context.ts`, `plugin/src/promise/tool.ts`, and `tui/src/feature-plugins/sidebar/mcp.tsx` are identical at the 2 tags.
