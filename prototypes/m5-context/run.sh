#!/bin/sh
# PROTOTYPE. usage: sh run.sh [A|B|C|D|B1|B2|B3|T1|T2|T3|T4]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/config/opencode" "$work/data" "$work/state" "$work/cache" "$work/project/.opencode/plugins/proto"
# The theme and the mouse settings of the user, without the installed Plugins.
if [ -f "$HOME/.config/opencode/cli.json" ]; then
  jq 'del(.plugins)' "$HOME/.config/opencode/cli.json" > "$work/config/opencode/cli.json"
fi
printf "export { default } from '%s/tui.tsx';\n" "$here" > "$work/project/.opencode/plugins/proto/tui.tsx"
cd "$work/project"
git init -q
XDG_CONFIG_HOME="$work/config" XDG_DATA_HOME="$work/data" XDG_STATE_HOME="$work/state" XDG_CACHE_HOME="$work/cache" \
  PROTO_VARIANT="${1:-T1}" opencode --standalone
