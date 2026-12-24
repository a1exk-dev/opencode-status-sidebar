// PROTOTYPE. Draws a capture of the terminal as a PNG.
// node render.mjs <in.ansi> <out.png> [--crop=<first column>] [--rows=<n>] [--font=<name>] [--bg=<css color>] [--px=<font size>] [--scale=<n>]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
const [input, out, ...flags] = process.argv.slice(2);
const output = resolve(out);
const opt = Object.fromEntries(flags.map((f) => f.slice(2).split('=')));
const px = Number(opt.px ?? 14), W = px * 0.6, H = Math.round(px * 1.3), crop = Number(opt.crop ?? 0);
const esc = (c) => ({ '&': '&amp;', '<': '&lt;' })[c] ?? c;
const wide = (c) => /\p{Emoji_Presentation}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uff00-\uff60]/u.test(c);
let s = {}; const cells = [];
const sgr = (codes) => {
  const p = codes === '' ? [0] : codes.split(/[;:]/).map(Number);
  for (let i = 0; i < p.length; i += 1) {
    const c = p[i];
    if (c === 0) s = {}; else if (c === 1) s.b = 1; else if (c === 2) s.d = 1; else if (c === 3) s.i = 1; else if (c === 4) s.u = 1;
    else if (c === 7) s.r = 1; else if (c === 9) s.s = 1; else if (c === 22) { delete s.b; delete s.d; } else if (c === 23) delete s.i;
    else if (c === 24) delete s.u; else if (c === 27) delete s.r; else if (c === 29) delete s.s; else if (c === 39) delete s.fg; else if (c === 49) delete s.bg;
    else if ((c === 38 || c === 48) && p[i + 1] === 2) { s[c === 38 ? 'fg' : 'bg'] = `rgb(${p[i + 2]},${p[i + 3]},${p[i + 4]})`; i += 4; }
    else if ((c === 38 || c === 48) && p[i + 1] === 5) throw new Error('indexed color');
  }
};
readFileSync(input, 'utf8').replace(/\n$/, '').split('\n').forEach((line, y) => {
  let x = 0;
  for (const m of line.matchAll(/\x1b\[([0-9;:]*)m|\x1b[^m]*?[\\@-~]|([\s\S])/gu)) {
    if (m[1] !== undefined) sgr(m[1]);
    else if (m[2] === '\ufe0e' || m[2] === '\ufe0f') continue; // No cell.
    else if (m[2] !== undefined) { cells.push({ x, y, c: m[2], ...s }); x += wide(m[2]) ? 2 : 1; }
  }
});
const cols = Math.max(...cells.map((c) => c.x)) + 1, rows = Number(opt.rows ?? Math.max(...cells.map((c) => c.y)) + 1);
// The most used background fills the image.
const count = {}; for (const c of cells) if (c.bg) count[c.bg] = (count[c.bg] ?? 0) + 1;
const page = opt.bg ?? Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '#0a0a0a';
const w = (cols - crop) * W, h = rows * H; let bg = '', fg = '';
for (const c of cells) {
  if (c.x < crop || c.y >= rows) continue;
  let [f, b] = [c.fg ?? '#eee', c.bg]; if (c.r) [f, b] = [b ?? page, f];
  const X = (c.x - crop) * W, Y = c.y * H;
  if (b) bg += `<rect x="${X}" y="${Y}" width="${W + 0.4}" height="${H + 0.4}" fill="${b}"/>`;
  // Blocks and lines fill the full cell, as in a terminal.
  const code = c.c.codePointAt(0);
  const block = { '█': [0, 0, 1, 1], '▀': [0, 0, 1, 0.5], '▌': [0, 0, 0.5, 1], '▐': [0.5, 0, 0.5, 1], '┃': [0.4, 0, 0.2, 1], '╹': [0.4, 0, 0.2, 0.5], '━': [0, 0.44, 1, 0.12], '─': [0, 0.47, 1, 0.06] }[c.c]
    ?? (code >= 0x2581 && code <= 0x2587 ? [0, 1 - (code - 0x2580) / 8, 1, (code - 0x2580) / 8] : undefined);
  const dim = c.d ? ' opacity=".6"' : '';
  if (block) fg += `<rect x="${X + block[0] * W}" y="${Y + block[1] * H}" width="${block[2] * W + (block[2] === 1 ? 0.3 : 0)}" height="${block[3] * H + (block[3] === 1 ? 0.3 : 0)}" fill="${f}"${dim}/>`;
  else if (c.c !== ' ') fg += `<text x="${X}" y="${Y + H * 0.76}" fill="${f}"${dim}${c.b ? ' font-weight="700"' : ''}${c.i ? ' font-style="italic"' : ''}${c.s ? ' text-decoration="line-through"' : c.u ? ' text-decoration="underline"' : ''}>${esc(c.c)}</text>`;
}
const pad = px, html = output.replace(/\.png$/, '.html');
writeFileSync(html, `<!doctype html><meta charset="utf8"><style>body{margin:0;background:${page}}svg{display:block;padding:${pad}px}text{font-family:"${opt.font ?? 'JetBrainsMono Nerd Font'}";font-size:${px}px;white-space:pre}</style><svg width="${w}" height="${h}">${bg}${fg}</svg>`);
const shells = `${homedir()}/.cache/ms-playwright`;
const shell = readdirSync(shells).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1);
execFileSync(`${shells}/${shell}/chrome-headless-shell-linux64/chrome-headless-shell`, ['--no-sandbox', '--hide-scrollbars', `--force-device-scale-factor=${opt.scale ?? 2}`,
  `--window-size=${Math.ceil(w + 2 * pad)},${Math.ceil(h + 2 * pad)}`, `--screenshot=${output}`, `file://${html}`], { stdio: 'pipe' });
