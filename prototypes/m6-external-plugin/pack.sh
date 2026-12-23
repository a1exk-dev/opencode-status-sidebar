#!/bin/bash
# PROTOTYPE. Builds and packs this Plugin and the 2 author Plugins into $1. Run it in the root of the repo.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=$1; mkdir -p "$out"; rm -rf "$out"/{weather,builds,changed}
bun run build >/dev/null
npm pack --silent --pack-destination "$out" >/dev/null
mv "$out"/a1exk-dev-opencode-status-sidebar-0.0.0.tgz "$out/host.tgz"
cp "$out/host.tgz" "$out/sdk-weather.tgz"
# The copy of `builds` is different: `done` is `B`, and the gap after a mark has 3 columns.
mkdir "$out/changed"; tar xzf "$out/host.tgz" -C "$out/changed"
sed -i -e "s/glyph: '\\\\u{F0133}'/glyph: 'B'/" -e "s/GAP = '  '/GAP = '   '/" "$out/changed/package/dist/parts/mark.js"
grep -q "glyph: 'B'" "$out/changed/package/dist/parts/mark.js"; grep -q "GAP = '   '" "$out/changed/package/dist/parts/mark.js"
tar czf "$out/sdk-builds.tgz" -C "$out/changed" package
author() {
  cp -r "$here/$1" "$out/$1"; cp "$here/build.ts" "$here/tsconfig.json" "$out/$1/"
  cd "$out/$1"
  bun install --silent; node_modules/.bin/tsc; bun build.ts
  npm pack --silent --pack-destination "$out" >/dev/null
  echo "$1: $(wc -c < dist/tui.js) bytes, imports: $(grep -oE 'from ?"[^"]+"' dist/tui.js | sort -u | tr '\n' ' ')"
}
author weather & a=$!; author builds & b=$!; wait $a; wait $b
