import solid from 'vite-plugin-solid';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [solid({ solid: { generate: 'universal', moduleName: '@opentui/solid' } })],
  resolve: { conditions: ['browser'] },
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
    server: { deps: { inline: [/@opentui\/solid/, /solid-js/] } },
  },
});
