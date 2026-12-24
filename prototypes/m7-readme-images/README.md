# Prototype: the images of the README

This code is throwaway code. Do not merge it. It answers the ticket [How do the images of the README look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/203).

## Result

The README shows 2 images side by side, directly below the first sentence, in the Catppuccin theme:

- `samples/sidebar.png`: the opencode window with the Sidebar.
- `samples/settings.png`: the same window with the settings view.

The ticket gives all decisions.

## Run it

You need opencode, tmux, Node, git, JetBrainsMono Nerd Font, and the headless Chromium of Playwright. Run these commands in the root of the repo:

```sh
bun run build
npm pack --pack-destination /tmp/readme-images
node prototypes/m7-readme-images/demo.mjs /tmp/readme-images/*.tgz /tmp/readme-images/work cat catppuccin 122 52
node prototypes/m7-readme-images/render.mjs /tmp/readme-images/work/cat/mixed.ansi /tmp/readme-images/sidebar.png
node prototypes/m7-readme-images/render.mjs /tmp/readme-images/work/cat/settings-plugins.ansi /tmp/readme-images/settings.png
```

The run takes approximately 40 seconds. It uses a separate HOME folder and calls no real model.

## Files

- `session.mjs`: the prompts of the user and the answers of the fake model.
- `demo.mjs`: the fake model, the sample project, and the control of opencode in tmux.
- `mcp-stub.mjs`: a small MCP server with fixed tools.
- `render.mjs`: draws a capture of the terminal as a PNG.
