import { Rpc } from '@opencode/plugin/rpc';

// The RPC between the 2 parts of the Plugin. The server part answers it, and the TUI part calls it. The 2 parts share only
// this file.
export const StatusRpc = Rpc.define({
  id: 'a1exk-dev.opencode-status-sidebar',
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
