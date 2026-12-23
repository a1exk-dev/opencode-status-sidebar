# PROTOTYPE. `python3 scenarios.py <folder of pack.sh> <opencode binary> <label> [scenario...]`
import base64, hashlib, http.server, json, os, re, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import Oc
PK, BIN, LABEL, *ONLY = sys.argv[1:]
PK = os.path.abspath(PK)
BASE = os.path.dirname(PK)
HOST, WEATHER, BUILDS = (f'file:{PK}/{n}' for n in ('host.tgz', 'proto-weather-0.0.1.tgz', 'proto-builds-0.0.1.tgz'))
OFF = {'package': HOST, 'options': {'plugins': {i: {'enabled': False} for i in ('context', 'speed', 'todo', 'skills', 'agents')}}}
def pkg(p, **o): return {'package': p, 'options': o}
def opened(name, **k):
    o = Oc(f'{LABEL}-{name}', BIN, BASE, **k); o.out = []
    o.say = lambda t, x='': o.out.append(f'- {t}\n{x}' if x else f'- {t}')
    return o
def ready(o):
    o.until('Ask anything', 20); time.sleep(1); o.type('!true'); o.keys('Enter'); o.until('MCP:', 15); time.sleep(1)
def glyphs(o, name, n=8):
    seen = []
    for _ in range(n):
        line = next((l for l in o.screen() if name in l[o.w-42:]), '')
        seen.append(line[o.w-42:].strip()[:1]); time.sleep(.13)
    return seen
def draw():
    o = opened('draw', cli=[OFF, WEATHER, BUILDS]); ready(o); o.say('expanded', o.side())
    a = glyphs(o, 'Lima'); o.say(f'moving mark in Weather: {len(set(a))} different glyphs in 8 captures')
    a = glyphs(o, 'linux'); o.say(f'moving mark in Builds: {len(set(a))} different glyphs in 8 captures')
    o.click('Weather:'); o.click('Builds:'); o.say('folded', o.side())
    o.tm('resize-window', '-t', o.n, '-x', '150', '-y', '46')
    return o
def colors(o):
    # The color of a muted text of this Plugin, and of the muted detail in the copied ListRow of Weather.
    rows, found = o.tm('capture-pane', '-e', '-p', '-t', o.n).split('\n'), {}
    for text in ('no MCP servers', '12C'):
        line = next((l for l in rows if text in l), ''); found[text] = re.findall(r'38;2;(\d+;\d+;\d+)', line[:line.find(text)])[-1:]
    return found
def theme():
    o = opened('theme', cli=[OFF, WEATHER, BUILDS]); ready(o); a = colors(o); o.say('muted colors before', f'  {a}')
    o.slash('themes'); o.keys('Down', 'Down', 'Down', 'Enter'); time.sleep(.6); b = colors(o); o.say('muted colors after a change of the theme', f'  {b}')
    o.say(f'changed: {a != b}, equal: {b["12C"] == b["no MCP servers"]}'); return o
def tally():
    # A long title gives the Tally less room, so the short form must show.
    o = opened('tally', cli=[OFF, pkg(WEATHER, title='Weather in all the cities'), BUILDS]); ready(o)
    o.click('Weather in'); o.say('folded with a long title', o.side()); return o
def settings():
    o = opened('settings', cli=[OFF, WEATHER, BUILDS]); ready(o); o.slash('status-sidebar'); o.keys('Enter')
    o.keys(*['Down'] * 6, wait=.15); o.say('selected Weather', o.text_mid())
    o.keys('Enter'); o.keys('Down', 'Right'); o.say('unit changed', o.text_mid()); o.keys('Escape', 'Escape', 'Escape')
    o.say('Sidebar after the change', o.side()); return o
def late():
    o = opened('late', cli=[OFF, BUILDS, pkg(WEATHER, delay=9000, leave=6000)]); ready(o)
    o.slash('status-sidebar'); o.keys('Enter'); o.say('before the entry: Weather on the screen = ' + str('Weather' in o.text()))
    o.until('Weather', 15); time.sleep(.3); o.say('entry arrived, settings view open', o.text_mid())
    # Weather is the last row after its late arrival. `up` from the first row goes to the last row.
    o.keys('Up', 'Enter', wait=.3); o.say('level of Weather', o.text_mid())
    end = time.time() + 12
    while time.time() < end and 'Unit' in o.text(): time.sleep(.05)
    time.sleep(.3); o.say('entry left', o.text_mid()); return o
def names(o): return 'on the screen: ' + ', '.join(n for n in ('MCP', 'Weather', 'Builds', 'Second') if n + ':' in o.side())
def toggle(o, id):
    o.slash('plugins'); time.sleep(.4); o.type(id); o.keys(TOGGLE); time.sleep(.6); o.keys('Escape'); time.sleep(.5)
TOGGLE = 'Enter'
def off():
    o = opened('off', cli=[OFF, WEATHER, BUILDS]); ready(o); o.say('start', '  ' + names(o))
    for id, what in (('acme', 'Weather off'), ('acme', 'Weather on'), ('status-sidebar', 'this Plugin off'), ('status-sidebar', 'this Plugin on')):
        toggle(o, id); o.say(what, '  ' + names(o))
    return o
def local(o, title):
    # A local folder with the built file, so a change of the file is a hot reload.
    d = o.cfg + '/plugins/weather'; os.makedirs(d, exist_ok=True)
    text = open(f'{PK}/weather/dist/tui.js').read(); assert text.count('"Weather"') == 1
    open(d + '/tui.js', 'w').write(text.replace('"Weather"', f'"{title}"'))
def reload():
    o = opened('reload', cli=[OFF, BUILDS]); local(o, 'Weather'); ready(o); o.say('start', '  ' + names(o))
    local(o, 'Second'); o.until('Second:', 5); o.say('hot reload of Weather with the title Second', '  ' + names(o))
    toggle(o, 'status-sidebar'); local(o, 'Weather'); at = o.until('need opencode', 13)
    o.say(f'this Plugin off, then a hot reload of Weather. Toast: {at}'); return o
def equal():
    # The second Plugin has a different id but registers the same id of a Sidebar plugin.
    o = opened('equal', cli=[OFF, WEATHER]); local(o, 'Second')
    f = o.cfg + '/plugins/weather/tui.js'; t = open(f).read(); open(f, 'w').write(t.replace('acme.weather-plugin', 'acme.second-plugin'))
    at = o.until('2 Sidebar plugins', 8); o.say(f'toast: {at is not None}'); ready(o); o.say('2 equal ids', '  ' + names(o))
    toggle(o, 'acme.weather-plugin'); o.say('Plugin acme.weather-plugin off', '  ' + names(o))
    toggle(o, 'acme.weather-plugin'); o.say('Plugin acme.weather-plugin on', '  ' + names(o))
    toggle(o, 'acme.weather-plugin'); o.say('Plugin acme.weather-plugin off', '  ' + names(o)); return o
def host_off():
    # The Plugin of the author registers again, and the user then turns this Plugin off in less than 10 seconds.
    o = opened('hostoff', cli=[OFF, WEATHER]); ready(o); toggle(o, 'acme'); toggle(o, 'acme'); toggle(o, 'status-sidebar')
    o.say('this Plugin off', '  ' + names(o)); at = o.until('need opencode-status-sidebar', 13); o.say(f'toast: {at}'); return o
def slow(where):
    # A local npm registry. The first download of this Plugin takes 14 seconds.
    name, asked = '@a1exk-dev/opencode-status-sidebar', []
    data = open(f'{PK}/host.tgz', 'rb').read()
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            asked.append(f'{time.time() - t0:.1f}s {self.path}')
            body = data
            if self.path.endswith('.tgz'): time.sleep(14)
            elif 'opencode-status-sidebar' in self.path:
                meta = json.loads(subprocess.run(['tar', 'xzOf', f'{PK}/host.tgz', 'package/package.json'], capture_output=True).stdout)
                meta['dist'] = {'tarball': f'http://127.0.0.1:{port}/host.tgz', 'integrity': 'sha512-' + base64.b64encode(hashlib.sha512(data).digest()).decode()}
                body = json.dumps({'name': name, 'dist-tags': {'latest': '0.0.0'}, 'versions': {'0.0.0': meta}}).encode()
            else: self.send_error(404); return
            self.send_response(200); self.send_header('content-length', str(len(body))); self.end_headers(); self.wfile.write(body)
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_port
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    t0, host = time.time(), {**OFF, 'package': name}
    o = opened('slow' + where, npmrc=f'registry=http://127.0.0.1:{port}/\n', **({'cli': [host, WEATHER, BUILDS]} if where == 'cli' else {'cli': [WEATHER, BUILDS], 'server': [host]}))
    at = o.until('need opencode-status-sidebar', 18); o.say(f'this Plugin in {where}. Toast: {at}')
    end = t0 + 40
    while time.time() < end and 'host start' not in o.trace(): time.sleep(.2)
    time.sleep(1); o.say('requests to the registry', '  ' + ', '.join(asked)); return o
def slow_cli(): return slow('cli')
def slow_server(): return slow('server')
def absent():
    o = opened('absent', cli=[WEATHER, BUILDS]); at = o.until('need opencode-status-sidebar', 20)
    o.say(f'toast after {at and round(at, 2)} s', '\n'.join('  |' + l[o.w-60:].rstrip() for l in o.screen()[:12] if l.strip())); return o
def two_passes():
    # The Plugin of the author is in cli.json, and this Plugin is in opencode.json, with an empty cache.
    o = opened('two', cli=[WEATHER, BUILDS], server=[OFF]); t = o.until('need opencode-status-sidebar', 14)
    o.say(f'toast: {t}'); return o
def errors():
    o = opened('errors', cli=[OFF, WEATHER, pkg(BUILDS, mode='create-error')]); ready(o); o.say('create throws', o.side()); return o
def render_error():
    o = opened('rerror', cli=[OFF, WEATHER, pkg(BUILDS, mode='render-error')]); ready(o); o.say('render throws', o.side()); return o
Oc.text_mid = lambda self: '\n'.join('  |' + l[30:112].rstrip() for l in self.screen() if l[40:104].strip())
ALL = [draw, theme, tally, settings, late, off, reload, equal, host_off, slow_cli, slow_server, absent, two_passes, errors, render_error]
def go(f):
    try: o = f(); r = '\n'.join(o.out) + '\n- trace\n' + o.trace(); o.stop(); return r
    except Exception as e: return f'FAILED {e!r}'
todo = [f for f in ALL if not ONLY or f.__name__ in ONLY]
with ThreadPoolExecutor(6) as ex:
    for f, r in zip(todo, ex.map(go, todo)): print(f'\n## {LABEL} {f.__name__}\n{r}')
