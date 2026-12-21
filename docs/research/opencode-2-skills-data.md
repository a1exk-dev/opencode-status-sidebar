# Which skills data a Plugin can read in opencode 2

This document answers the ticket [Which skills data can a Plugin read, and for which skills?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/76). It gives facts and options. It makes no design decision.

## Result

- A Plugin can find each skill that a session used. The skills are in 3 places of the message list: `skill` tool calls, the `skills` field of user messages, and messages of the type `skill`.
- opencode 2 has no slash command for each skill. The user attaches a skill as a chip with `@skill-id` or with the `/skills` dialog. The chip is in the `skills` field of the user message.
- A skill entry has no source field. It has a `path`. A Plugin can derive the source from the path in most cases, but not for the skills that another Plugin adds.
- A Plugin can find the skills of a subagent. The subagent is a child session with its own message list. After a resume, the Plugin must load that list.
- The server keeps all messages after a resume and after a compaction. Only the reactive list has the limit of 20 messages. `client.message.list` reads the older messages.

## Sources and method

- **Source reading:** `anomalyco/opencode` at tag `v2.5.1` (the minimum version) and at tag `v2.6.7` (the newest 2.x tag on 2026-12-21). Each `path:line` is at `v2.5.1` and relative to `packages/`, unless the text gives a different path or tag.
- **Runs:** the npm package `@opencode/cli` at `2.5.1` and `2.6.6` on Linux. A throwaway Plugin sent prompts through `context.client` and wrote each result to a log. A local fake model made the tool calls. The runs used scratch XDG folders. "Run" below means that the two versions gave the same result.
- **Newest version:** npm had no `2.6.7`, so I did not run that version.
- **Files that are identical at the 2 tags:** `schema/src/skill.ts`, `schema/src/prompt.ts`, `core/src/skill.ts`, `core/src/tool/plugin/skill.ts`, `core/src/plugin/skill.ts`, `core/src/plugin/mcp-skill.ts`, `core/src/config/plugin/skill-file.ts`, `core/src/config/plugin/command.ts`, `server/src/handlers/message.ts`, `plugin/src/tui/context.ts`, and `tui/src/plugin/api.tsx`.
- **Files that differ:** I compared the code of each claim at the 2 tags. The behavior in this document is the same, with one exception: the default subagent depth.
- **Installed types:** `@opencode/client` 2.6.4 in `node_modules` has the same `SkillInfo` type (`dist/promise/generated/types.d.ts:900`).

## Where a used skill is in the message list

| How the skill starts | Place in the message list | Fields |
|---|---|---|
| The model calls the `skill` tool | An assistant message, `content[]` item with `type: "tool"` and `name: "skill"` | `state.input.id`, `state.metadata.name`, `state.metadata.directory` |
| The user attaches a chip | A user message, `skills[]` | `id`, `name`, `text`, `mention` |
| A client calls `client.experimental.session.skill` | A message with `type: "skill"` | `skill` (the ID), `name`, `text` |

### Skill tool calls

The input of the tool is only `{ id }` (`core/src/tool/plugin/skill.ts:12-14`). The metadata is `{ name, directory }` (`:62-66`). In the run, a completed call had this content:

```json
{
  "type": "tool",
  "id": "call_f8nk5hyt0fg",
  "name": "skill",
  "time": { "created": 1797890254764, "ran": 1797890254766, "completed": 1797890254771 },
  "state": {
    "status": "completed",
    "input": { "id": "proj-skill" },
    "metadata": { "name": "Proj Skill", "directory": "<project>/.opencode/skills/proj-skill", "truncated": false },
    "content": [{ "type": "text", "text": "<skill_content name=\"Proj Skill\">..." }]
  },
  "executed": false
}
```

- **Status:** `state.status` is `streaming`, `running`, `completed`, or `error` (`schema/src/session-message.ts:137-172`). While the status is `streaming`, `state.input` is a string and not an object (`:139`).
- **Failed call:** an unknown skill gives the status `error`, with `input.id` and with no metadata (run). A call that the user or a permission rule rejects also fails (`core/src/tool/plugin/skill.ts:52-67`, source only). Thus, a list of used skills must examine the status.
- **ID and name:** `metadata.name` is the `name` from the frontmatter. `input.id` is the folder name (`core/src/config/plugin/skill-file.ts:44-55`). They can differ, for example `proj-skill` and `Proj Skill`.
- **Reactive:** the call appears in `data.session.message.list` with no reload (run). The `session.tool.success` event also has the metadata, but not the tool name or the input (run).
- **Precedent:** the opencode TUI reads the same fields for its `Skill "<name>"` row. It uses `metadata.name`, and then `input.id` (`tui/src/routes/session/index.tsx:3938-3945`).

The `read` tool can also read the files of a skill. A `skill://<id>/...` path checks the `skill` permission but makes a tool call with the name `read` (`core/src/tool/plugin/read.ts:71-88`). The message list has no `skill` call for this read.

### Skills that the user starts

- **No slash command for each skill:** the `/` menu holds only the TUI commands and the entries of `data.location.command.list` (`tui/src/component/prompt/autocomplete.tsx:482-508`). Skills are in the `@` menu (`:436-450`).
- **`/skills`:** this slash command opens a dialog. The dialog inserts an `@skill-id` chip (`tui/src/component/prompt/index.tsx:676-709`).
- **Typed text:** in the run, the prompt text `/proj-skill typed` gave a user message with only `text`. opencode loaded no skill.
- **Chip:** the server adds the skill to the user message as `{ id, name, text, mention }` (`core/src/session/prompt.ts:56-79`). In the run, the message list had this field after the prompt. If one prompt has the same skill 2 times, only the first item has `text` (`:63-64`).
- **Time:** the local row of a new prompt has no `skills` field. The field appears when the server confirms the prompt (`client/src/solid/data.ts:2090-2093`).
- **Custom command with a chip:** the user message has the expanded template text and the `skills` field (run). The message has no command name (run). Thus, a Plugin cannot find the command from the message.
- **Event:** a chip does not send `session.skill.activated` (run).

### Messages of the type `skill`

`client.experimental.session.skill` sends `session.skill.activated` (`core/src/session/session.ts:258-275`). The server then stores a message with `type: "skill"` (`core/src/session/message-updater.ts:182-191`).

The TUI data store does not handle this event (`client/src/solid/data.ts` has no case for it, at the 2 tags). In the run, the message was not in `data.session.message.list` until the Plugin called `invalidate` and `sync`. I found no part of the opencode TUI that makes this call. Another Plugin or another client can make it.

## The source of a skill

`SkillInfo` has only `id`, `name`, `description`, `autoinvoke`, `path`, and `content` (`schema/src/skill.ts:26-36`). The `skill` tool call has only the folder. The server knows the MCP server of a skill, but the API does not give that field (`core/src/skill.ts:83-85`, `:186-193`, `:318-320`).

A Plugin can derive the source from `path`:

| Source | `path` | Seen in the run |
|---|---|---|
| Built-in | `skill://<id>/SKILL.md`, for example `skill://opencode/SKILL.md`, `skill://report/SKILL.md`, `skill://browser/SKILL.md` | Yes |
| MCP server | `skill://<server>:<name>/SKILL.md`. The ID also has the server name (`core/src/plugin/mcp-skill.ts:102-134`). | No, source only |
| User | `<config>/opencode/skills/...`, `~/.claude/skills/...`, or `~/.agents/skills/...` | Yes, for the first 2 |
| Project | `.opencode/skills/...`, `.claude/skills/...`, or `.agents/skills/...`, in the current folder or a parent folder | Yes, for the first |
| Path in the `skills` config | Any folder. The config file can be the user file or the project file. | Yes |
| URL in the `skills` config | `<cache>/skills/<hash>/<name>/...` (`core/src/skill/discovery.ts:106-116`) | No, source only |
| Server Plugin | Any value that the Plugin gives (`core/src/plugin/host.ts:534`) | Yes |

The docs give the folder list and the precedence (`services/site/src/docs/content/skills.mdx:44-51` and `:174-181`, relative to the repo root).

Limits of the path method:

- **Skills from a server Plugin:** the entry has no Plugin name. In the run, a Plugin added the path `/nowhere/plugin-skill/SKILL.md`, and opencode kept it. A Plugin can also use a `skill://` path. Then the skill looks built-in.
- **Paths from the config:** the entry does not tell which config file has the path.
- **Symbolic links:** for `.claude/skills` and `.agents/skills`, opencode resolves a link of the `skills` folder before the scan (`core/src/config/plugin/skill.ts:249-256`). Then `path` shows the target of the link.
- **Same ID in 2 places:** the list has one entry for each ID. The later source replaces the earlier source (`core/src/skill.ts:250-252`).
- **Old sessions:** a skill of an old session can be absent from the current list. The tool call still has `metadata.directory`. The chip has the folder only in its `text`, in the line `Base directory for this skill: ...` (`core/src/skill.ts:128-146`).

### Facts about the skill list

- The list is for one location. When the session has a different folder, the Plugin must give the location of the session. In a run on `2.6.6` where the session had a different folder, the `skill` tool could not load a project skill that was in the list of the TUI folder.
- `list(location)` gives `undefined` before the first `sync(location)`. The `skill.updated` event refreshes a loaded list (`client/src/solid/data.ts:1583`, `:1669-1687`).
- The list has all skills, with no permission filter (`server/src/handlers/skill.ts:10`). The model sees only the skills that have a description, that the policy permits, and that do not have `autoinvoke: false` (`core/src/skill/instructions.ts:61-68`).
- The model can still load a skill with `autoinvoke: false` when it knows the ID (run).
- `content` holds the full text of each skill. For an MCP skill, `content` is empty until the first load (`schema/src/skill.ts:33-35`).

## Skills of a subagent

- **Link:** the `subagent` tool makes a child session with `parentID` (`core/src/tool/plugin/subagent.ts:147`). The metadata of the tool call has the `sessionID` of the child (`:193`, run).
- **List of sessions:** `data.session.family(sessionID)` gives the IDs of the family, with the parent. `data.session.get(id).agent` gives the agent name (run).
- **Live:** the child messages arrive in `data.session.message.list(childID)` from the events, with no `sync` call. In the run, the child list had the `skill` call.
- **After a resume:** the child ID is in the family, but the child message list is empty. After `data.session.message.sync(childID)`, the list had the `skill` call (run).
- **Deeper levels:** the setting `experimental.subagent_depth` limits the levels. Its default value is 1 at `v2.5.1` and 2 at `v2.6.7` (`core/src/session/subagent-depth.ts:14` and `:13`). Thus, at `v2.6.7` a subagent can start a subagent by default. The session screen loads only the direct children of the open session (`tui/src/routes/session/index.tsx:385`, `client/src/solid/data.ts:2112-2132`). A child of a child is possibly absent from the family after a resume. I did not run this case.
- **Cost:** each child needs at least one request.

## After a resume

`sync` reads the newest 20 messages (`client/src/solid/data.ts:95`, `:2174-2181`). An `idle` marker is also a message. In the run, a simple turn had 3 messages: `user`, `assistant`, and `idle`. Thus, 20 messages hold fewer than 7 simple turns.

In the run, the session had 70 messages, and the skills were in the first 32 messages. This table shows what the Plugin found after a restart:

| Read | Skills that it gave |
|---|---|
| `data.session.message.list(id)` | None (20 messages) |
| `client.message.list` with `limit: 200` | All |
| `client.message.list` with `type: "user"` | All chips, and no tool calls |
| `client.message.list` with `type: "skill"` | Only the `skill` messages |
| `client.session.context` | Only the skills after the last completed compaction |
| `data.session.message.loadMore(id, { all: true })` | All (70 messages in the reactive list) |

Facts about these reads:

- **`client.message.list`:** the `type` filter works before the page limit, so a small page can skip other messages (`core/src/session/store.ts:137-148`). The filter accepts one type for each request. `cursor.next` gives the next page. A request with a cursor must have no `order` (`server/src/handlers/message.ts:38-39`). This read does not change the reactive list.
- **Response size:** the response has the full text of each tool result and each chip. I found no option that removes this text. I did not measure a large session.
- **`loadMore`:** this function exists at runtime (run), but `Plugin.Context` has no type for it (`plugin/src/tui/context.ts:84-89`). It also adds the old messages to the transcript that the TUI shows, because the Plugin and the TUI use the same data object (`tui/src/plugin/api.tsx:90`, `:185`).

## After a compaction

- **Message list:** a compaction deletes no message. In the run, all skills stayed in `data.session.message.list` after a completed manual compaction. After a restart, `client.message.list` still gave all skills.
- **Model context:** `client.session.context` starts at the last completed compaction (`core/src/session/history.ts:221-242`). In the run, it gave no skills after the compaction. Recent user messages that the compaction keeps lose their skills (`core/src/session/compaction.ts:1170-1172`, and `:1306` at `v2.6.7`).

Thus, a Plugin can tell 2 facts apart: "the session used this skill" and "the skill text is in the model context now". The first fact comes from the message list. The second fact comes from `client.session.context`.

A committed revert is different. It deletes the messages from the revert point to the end (`core/src/session/projector.ts:1168-1185`). A used skill then goes out of the message list (source only).

## Options for a Sidebar plugin

These options do not exclude each other.

| Option | Finds | Limit |
|---|---|---|
| Read only `data.session.message.list` | Live tool calls and chips | Loses skills after a resume with more than 20 messages |
| Also read `client.message.list` one time for each session | All skills of the session | Reads the full history, in pages of 200 or fewer |
| Also save the found skills in `context.storage.store` | Skills that the Plugin saw | Has no skills from a time without the Plugin. Must handle a revert. |
| Also read each child in `data.session.family` | Skills of subagents | One or more requests for each child after a resume |

## Comparison with claude-tui

The `skills` list of claude-tui is a log of each skill that the session used. A repeated use adds no row, and no row leaves (`docs/adr/0002-skills-is-a-log.md` in claude-tui).

| Fact | claude-tui | opencode 2 |
|---|---|---|
| Live signal | The `skill.prompt` event | The message list. No event covers all 3 places. |
| Source | The event, then the skill listing, then the folder (`ctui/hooks/skills.ts`) | Only the path |
| Resume | Reads `Skill` tool uses and `<command-name>` text from the transcript | Reads tool calls and `skills[]` from `client.message.list` |

The data of opencode 2 can give the same log.

## Not verified

- A run on `v2.6.7`.
- Real key input for the `@` menu and the `/skills` dialog. The run sent the same `skills` field through the API.
- MCP skills and URL skills in a run.
- A rejected permission request, a fork, and a revert in a run.
- An automatic compaction. The run used a manual compaction.
- A subagent of a subagent after a resume.
- The response time and size of `client.message.list` for a large session.
