<!-- cspell:ignore codemode keybind ctui -->

# Data and events of agents and shells in opencode 2

This document answers [Which data and events do agents and shells give a Plugin?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/78). It gives facts and options. It makes no design decision.

## Result

- A Plugin can show running subagents and running shells from reactive data.
- An ended subagent stays readable as a session, with its outcome and its times. An ended shell and an ended job leave the data immediately.
- End events arrive one time and opencode does not send them again after a reconnect. A Plugin can miss an end.
- No single event tells how a shell ended. `shell.exited` gives the status and the exit code. The job event says `completed` for a shell that ends with exit code 3.
- The host draws no sidebar in the session of a subagent.
- The host shows one toast: "Session failed". It also shows that toast for a failed subagent.

## Sources and versions

- "251" is opencode tag `v2.5.1` (`d98c6c18`), the minimum version. "267" is tag `v2.6.7` (`adc70118`), the newest 2.x tag on 2026-12-21.
- Each path starts at `packages/` in the opencode repository. When a source gives one line, the line is for `v2.5.1`. A second line after "267:" is for `v2.6.7`.
- "Run A" and "Run B" are throwaway runs on 2.5.1 and on 2.6.6, with a mock model and scratch XDG folders. Tag `v2.6.7` had no release binary, so the runs do not cover it.
- In each run, the sequence of the logged event types and states was the same on 2.5.1 and 2.6.6.
- Run A had a private server. Run B had a separate server behind a proxy that cut the connection for 5 seconds.

## Fields

| Item           | `data.session.family(id)` and `data.session.get(id)`                                               | `data.job.list(id)`                                                 | `data.shell.list(location)`                              |
| -------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------- |
| Holds          | Session IDs of the full tree, running and ended                                                    | Running background jobs of the session and of the sessions below it | Running shells of one location                           |
| Name           | `title`, from the `description` of the tool call                                                   | `title`, `description` (subagent), `command` (shell)                | `command`                                                |
| Agent type     | `agent`, the ID, for example `general`                                                             | `agent`, the display name, for example `General`                    | None                                                     |
| State          | `data.session.status(id)`: `running` or `idle`. `outcome`: `succeeded`, `failed`, or `interrupted` | `status`, always `running` in the list                              | `status`, always `running` in the list                   |
| Start          | `time.busy` for the last run, `time.created` for the session                                       | `time.started`                                                      | `time.started`                                           |
| End            | `time.idle`                                                                                        | `time.completed`, only in the event                                 | None in `shell.exited`. The server has `time.completed`. |
| Parent         | `parentID`                                                                                         | `sessionID` (owner), `childSessionID` (subagent)                    | `metadata.sessionID`                                     |
| Failure reason | Not in `SessionInfo`                                                                               | None                                                                | `exit`, only in the event                                |

Sources: `client/src/promise/generated/types.ts:2798` (267: `:2913`), `schema/src/job.ts:13-49` (267: `:14-74`), `schema/src/shell.ts:25-59` (same lines in 267), `core/src/tool/plugin/subagent.ts:146-186` (267: `:165`, `:208`), Run A.

More facts about the fields:

- `outcome` and `time.idle` keep the values of the previous run while a session runs again. Read `status` first (Run A).
- `family` is a flat list that contains the session itself and the root. `parentID` gives the tree (`client/src/solid/data.ts:717-759`, `:1825`).
- `shell.list` covers one location, not one session. The prompt footer keeps only the shells with `metadata.sessionID === sessionID`, so it does not count the shells of a subagent (`tui/src/routes/session/composer/tabs.ts:15-34`, 267: `:34`).
- `job.list` is marked "Experimental" (`plugin/src/tui/context.ts:114-117`, same file in 267).
- 267 adds optional fields to a job: `progress`, and the fields of `ShellPersistent` for a shell job (`schema/src/job.ts:27-64` in 267). They are not in 251.
- The failure reason of a subagent is `error.message` in `session.execution.failed` (`schema/src/session-event.ts:251-255`, same lines in 267; Run A: `mock bad request`).
- The `idle` message at the end of the session also holds `error`. A Plugin can read it later with `data.session.message.list(childID)`, after `data.session.message.sync(childID)` (`client/src/solid/data.ts:1371-1383`, type `SessionMessageIdle` in both tags). I did not run this path.

## Events

A Plugin gets these events through `data.on(type, handler)` and `data.listen(handler)`.

| What occurs                                   | Events, in the observed sequence                                                                                         | Source                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Subagent starts                               | `session.created` (with `parentID`, `title`, `agent`), `experimental.job.updated` `running`, `session.execution.started` | Run A                                                                    |
| Subagent succeeds                             | `session.execution.succeeded`, job `completed`                                                                           | Run A                                                                    |
| Subagent fails                                | `session.execution.failed` (with `error`), job `error`                                                                   | Run A                                                                    |
| User stops a subagent                         | Job `cancelled`, `session.execution.interrupted` with `reason: "user"`                                                   | Run A                                                                    |
| Foreground shell runs and ends                | `shell.created`, `shell.exited`, job `completed`. No job event at the start.                                             | Run A                                                                    |
| Background shell starts                       | `shell.created` with `metadata.background: true`, job `running`                                                          | Run A                                                                    |
| Foreground shell goes over its timeout        | Job `running`. The shell does not get `metadata.background`. The shell continues.                                        | Run B                                                                    |
| Shell ends with an exit code other than 0     | `shell.exited` with `status: "exited"` and `exit: 3`, job `completed`                                                    | Run A                                                                    |
| User stops the turn during a foreground shell | `shell.exited` with `status: "killed"`, job `completed`, `session.execution.interrupted` of the owner                    | Run B                                                                    |
| User kills a shell in the picker              | `client.shell.remove`: job `error`, `shell.exited` `killed`, `shell.deleted`                                             | `tui/src/routes/session/composer/shell-tab.tsx:104` (same in 267), Run A |
| A caller cancels a shell job                  | Job `cancelled`, `shell.exited` `killed`                                                                                 | Run A                                                                    |
| Background shell goes over its timeout        | `shell.exited` with `status: "timeout"`                                                                                  | `core/src/shell.ts:392-466`. Not run.                                    |
| User runs `!command`                          | `shell.created`, `session.shell.started`, `shell.exited`, `session.shell.ended`. No job.                                 | Run A                                                                    |

Consequences of these facts:

- `shell.exited` holds only `id`, `status`, and `exit`. It has no command, no session, and no time.
- The store removes the shell before the handler of the Plugin runs. `data.shell.get(id)` is empty there (both runs). A Plugin that needs the name must keep it from `shell.created` or from an earlier read.
- `killed` does not tell who stopped the shell. A user and the model give the same status. `job.cancel` and the picker give different job states.
- `interrupted` has the reasons `user`, `shutdown`, `superseded`, and `inactivity` (`schema/src/session-event.ts:261`, same line in 267). A stop by the model also gives `user`, because `execution.interrupt` always uses that reason (`core/src/session/execution.ts:200-204`).
- When the user stops the turn of the parent, a running subagent continues (Run B).

### One time only

- In both runs, each start and each end arrived one time.
- One subagent can start and end many times. A follow-up to the same child uses the same session ID and the same job ID (`core/src/session/subagent-job.ts:27`, 267: `:67`). Not run.
- A server restart starts the interrupted subagents again with the same ID, so start events arrive again (`core/src/session/execution/restart.ts:1404`, 267: `:1629`). Not run.
- 267 can send more `running` job events for one job, because it publishes progress (`core/src/job.ts:491` in 267). A `running` event is thus not always a start.
- 267 has the flag `subagent_join`, which is off by default in releases (`CHANGELOG.md:470` in 267). With the flag, a job can stay `running` after `session.execution.succeeded` while its own background work runs (`core/src/session/subagent-job.ts:76-86` in 267). Not run.

### Reconnect

- The event stream has no replay. The server makes a new queue for each connection and starts with `server.connected` (`server/src/event-feed.ts:98-108`, `server/src/handlers/event.ts:11-27`, `client/src/solid/connection.ts:99-116`).
- In Run B, a subagent failed and a shell ended while the connection was down. None of the end events arrived later.
- While the connection was down, the data still showed the subagent and the shell as running.
- After `server.connected`, the host read the state again. The ended shell and the ended jobs were gone, and the subagent had `outcome: "failed"`. The shell that still ran stayed in the list. No start event arrived for it.
- The host does this on the session route and for the current location (`tui/src/routes/session/index.tsx:379-400`, 267: `:415-430`; `tui/src/context/location.tsx:54`; `client/src/solid/data.ts:851-898`).

Thus, a Plugin that counts only events can keep a "running" row for all time. A Plugin that reads the data gets the correct state, but it does not learn how a missed shell ended.

## Foreground, background, session, and job

- A foreground shell and a background shell are the same `ShellInfo` in `shell.list`. The footer counts the two kinds together.
- `metadata.background` is `true` only when the call asked for the background, or when the user ran `!command` (`core/src/tool/plugin/shell.ts:552-556`, 267: `:659`; `core/src/session/shell.ts:25`).
- A shell with a `shell` job in `job.list` is in the background. This test also finds a shell that moved to the background after its timeout (Run B). It does not find a `!command` shell, which has no job.
- A subagent shows as a session and also as a job of the kind `subagent`. The job ID is the ID of the child session. A list that adds the two sources must remove the duplicates.
- Subagents of the `subagent` tool always run in the background (`core/src/tool/plugin/subagent.ts:53`, 267: `:61`).
- A child that a Code Mode script starts with `agent()` is a session. The source shows no subagent job for it (`core/src/tool/plugin/codemode-agents.ts:218`, `core/src/session/execution/subagent-report.ts:158`). Not run.
- The footer counts a child as active when its status is `running` or when it owns a job (`tui/src/routes/session/composer/tabs.ts:25-30`).

## Time that an ended entry stays

| Entry            | In the data of the Plugin                                                                                           | On the server                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Subagent session | Until the user or a program deletes the session. A session that the user opens again loads all its direct children. | Same                                                                                                                                      |
| Job              | Removed on the end event                                                                                            | `job.list` gave no ended job at the end of Run A                                                                                          |
| Shell            | Removed on `shell.exited`                                                                                           | `client.shell.get({ id })` finds the newest 25 ended shells of a location. A shell that the user kills in the picker is gone immediately. |

Sources: `client/src/solid/data.ts:900-912`, `:1606-1612` (267: `:1610`), `:2111-2133`; `core/src/shell.ts:56`, `:328-352` (267: `:55`, `:346`); `tui/src/routes/session/index.tsx:385` (267: `:415`). I did not run `client.shell.get`.

To show an ended shell, a Plugin must keep its own copy. To show an ended subagent, a Plugin can read the session, but the list then grows with each subagent of the session.

## Open the session of a subagent

A Plugin opens the session with this call (`tui/src/plugin/api.tsx:249`, same line in 267; Run A):

```ts
context.ui.router.navigate({ type: 'session', sessionID: childSessionID });
```

The user goes back in these ways:

- The key `up` runs the command `session.parent` (`tui/src/config/keybind.ts:143`, `tui/src/routes/session/index.tsx:1622`, 267: `:1741`).
- `esc` or a click on `esc` closes the picker, and this opens the parent (`index.tsx:1834-1841`, 267: `:1946`).
- A Plugin can call `navigate` with the `parentID`, or `context.keymap.dispatch('session.parent')`.

I read these ways in the source. I ran only the navigation to the child. `session.child.next` and `session.child.previous` have keys in the config, but no command uses them in the two tags.

The host draws this in the session of a subagent:

- No sidebar. `sidebarVisible` returns `false` for each session with a `parentID`, before it reads the setting of the user (`tui/src/component/session-frame.tsx:110`, 267: `:111`).
- In Run A, the host removed the `sidebar.content` slot on the navigation and did not mount it for the child.
- The picker with the tabs "Subagents", "Shell", and "Terminals" replaces the prompt. A permission request or a form replaces the picker (`index.tsx:270`, `:1833`, `:1846`, 267: `:280`, `:1958`).
- The slot `session.composer.top` stays, with the ID of the child session (Run A).

## Toasts of opencode

- The built-in plugin `opencode.notifications` shows the toast "Session failed" with the error message on `session.execution.failed`. It does this for a root session and for a subagent (`tui/src/feature-plugins/system/notifications.ts:79-96`, same file in 267; screen of Run B).
- The plugin shows no toast for the errors `provider.free-limit`, `provider.go-limit`, and `provider.go-access` (`notifications.ts:87`).
- The host shows no toast when a subagent starts, succeeds, or stops, and none for a shell (`notifications.ts:57-98`).
- The plugin asks for the sound `subagent_done` when a subagent ends. Sounds and system notifications are off by default (`tui/src/config/index.tsx:315-316`).
- The transcript of the parent gets a row, for example `↳ Shell finished · sleep 2; exit 3` (`index.tsx:2352-2390`, screen of Run A). The row says "finished" also for exit code 3.

The host shows one toast at a time. A new toast replaces the current toast. The host makes a queue only while the pointer is on the toast or while a queue exists (`tui/src/ui/toast.tsx:169-177`, 267: `:170`). A Plugin toast and the "Session failed" toast for the same failure thus replace each other. Two ends at the same time also show only the last toast.

`toast.show` accepts `sessionID`. When the user is in a different session family, the toast gets an "Open" action. In the same family, it gets no action (`tui/src/plugin/api.tsx:133-157`, same lines in 267).

## Comparison with claude-tui

| Topic                      | `claude-tui`                       | opencode 2                                                     |
| -------------------------- | ---------------------------------- | -------------------------------------------------------------- |
| Agent end                  | A poll or a notification row       | An event with the outcome                                      |
| Agent times                | Own clock                          | In the data                                                    |
| Agent failure reason       | None                               | `error.message`                                                |
| Shell failure              | Exit code in the notification text | `exit` in `shell.exited`                                       |
| Shell stopped by the model | No notification                    | `shell.exited` with `killed`                                   |
| Ended rows                 | The plugin keeps them              | The Plugin must keep shells. The host keeps subagent sessions. |

Source: `docs/agents/research/toasts-agents-shells.md` and `ctui/plugins/agents/index.tsx` in `claude-tui`.

## Not verified

- No run on 2.6.7, because it had no release binary. The source of 2.6.7 is the only evidence for that version.
- A follow-up to an existing subagent, and a server restart while a subagent runs.
- A nested subagent, and a shell that a subagent owns.
- A Code Mode `agent()` child.
- A background shell that goes over its timeout.
- `client.shell.get` for an ended shell, and the error in the `idle` message of a child.
- The two ways back to the parent with the keyboard and the mouse.
- The behavior with the flag `subagent_join`.
- A reconnect while the TUI is on the home route.
