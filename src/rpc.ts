import { Rpc } from '@opencode/plugin/rpc';

// The TUI part and the server part share only this file and `opencode-folders.ts`.

// The 2 parts have the same id, so one entry `-<id>` in a config file turns off the 2 parts.
export const PLUGIN_ID = 'a1exk-dev.opencode-status-sidebar';

// The tool of opencode that writes the todo list.
export const TODO_TOOL = 'todowrite';

// The RPC between the 2 parts. The server part answers it, and the TUI part calls it.
export const StatusRpc = Rpc.define({
  id: PLUGIN_ID,
  methods: {
    // Tells if the tool list of a location has the `todowrite` tool. The tool is off by default.
    todowrite: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: { on: { type: 'boolean' } },
        required: ['on'],
        additionalProperties: false,
      },
    },
    // Gives the folders in which the server finds its config, its cache, and the skills of the user.
    folders: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          home: { type: 'string' },
          config: { type: 'string' },
          cache: { type: 'string' },
        },
        required: ['home', 'config', 'cache'],
        additionalProperties: false,
      },
    },
    // Gives the number of tools for each namespace in the tool list of a location. opencode puts the tools of each MCP server in
    // a namespace. The answer has no tool name.
    toolCounts: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          counts: { type: 'object', additionalProperties: { type: 'integer', minimum: 1 } },
        },
        required: ['counts'],
        additionalProperties: false,
      },
    },
  },
  events: {},
});

// The answers as the TUI part gets them. A JSON Schema gives no type, so the TUI part must examine each value.
export type TodowriteAnswer = Rpc.Output<(typeof StatusRpc)['methods']['todowrite']['output']>;
export type FoldersAnswer = Rpc.Output<(typeof StatusRpc)['methods']['folders']['output']>;
export type ToolCountsAnswer = Rpc.Output<(typeof StatusRpc)['methods']['toolCounts']['output']>;
