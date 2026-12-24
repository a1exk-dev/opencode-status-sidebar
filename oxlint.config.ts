import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  // .agents and .claude hold agent skills from skills-lock.json. This repo does not own their code.
  // dist holds the output of the build script.
  ignorePatterns: [...cloudflare.ignorePatterns, '.agents/**', '.claude/**', 'dist/**'],
  // The OpenTUI elements are not DOM elements, so the React list of DOM properties does not apply.
  overrides: [{ files: ['**/*.tsx'], rules: { 'react/no-unknown-property': 'off' } }],
});
