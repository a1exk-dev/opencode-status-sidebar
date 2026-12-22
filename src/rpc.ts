import { Rpc } from '@opencode/plugin/rpc';

// The TUI part and the server part share only this file.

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
  },
  events: {},
});

// The answer of `todowrite` as the TUI part gets it. A JSON Schema gives no type, so the TUI part must examine the value.
export type TodowriteAnswer = Rpc.Output<(typeof StatusRpc)['methods']['todowrite']['output']>;
