import solid from 'vite-plugin-solid';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [solid({ solid: { generate: 'universal', moduleName: '@opentui/solid' } })],
  resolve: {
    conditions: ['browser'],
    // @opentui/solid imports solid-js/dist/solid.js. The tests must use the same copy of Solid, else a signal change does not draw again.
    alias: [
      { find: /^solid-js$/, replacement: 'solid-js/dist/solid.js' },
      { find: /^solid-js\/store$/, replacement: 'solid-js/store/dist/store.js' },
    ],
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/empty-registry.ts'],
    server: { deps: { inline: [/@opentui\/solid/, /solid-js/, /@opencode\/plugin/] } },
  },
});
