# PROTOTYPE. Starts a real opencode in tmux with its own HOME and gives captures of the Sidebar.
import json, os, shutil, subprocess, time
SOCK = 'm6proto'
class Oc:
    def __init__(self, name, binary, base, cli=None, server=None, w=150, h=46, keep=False, npmrc=''):
        self.n, self.w = name, w
        self.root = f'{base}/run/{name}'
        if not keep: shutil.rmtree(self.root, ignore_errors=True)
        self.home, self.proj, self.log = self.root + '/home', self.root + '/proj', self.root + '/log'
        cfg = self.home + '/.config/opencode'
        os.makedirs(cfg, exist_ok=True); os.makedirs(self.proj, exist_ok=True)
        json.dump({'plugins': cli or []}, open(cfg + '/cli.json', 'w'))
        json.dump({'plugins': server or [], 'autoupdate': False}, open(cfg + '/opencode.json', 'w'))
        self.cfg = cfg
        open(self.home + '/.npmrc', 'w').write(npmrc)
        self.tm('kill-session', '-t', name)
        env = f'env -i PATH=/usr/bin:/bin TERM=xterm-256color COLORTERM=truecolor LANG=C.UTF-8 HOME={self.home} PROTO_LOG={self.log}'
        self.t0 = time.time()
        self.tm('-f', '/dev/null', 'new-session', '-d', '-s', name, '-x', str(w), '-y', str(h), '-c', self.proj,
                f'{env} {binary} --standalone 2>{self.root}/err; echo EXIT $?; sleep 60')
    def tm(self, *a): return subprocess.run(['tmux', '-L', SOCK, *a], capture_output=True, text=True).stdout
    def screen(self): return self.tm('capture-pane', '-p', '-t', self.n).split('\n')
    def text(self): return '\n'.join(l.rstrip() for l in self.screen() if l.strip())
    def side(self): return '\n'.join('  |' + l[self.w - 42:].rstrip() for l in self.screen() if l[self.w - 42:].strip())
    def keys(self, *k, wait=.35):
        for x in k: self.tm('send-keys', '-t', self.n, x); time.sleep(wait)
    def type(self, t, wait=.5): self.tm('send-keys', '-t', self.n, '-l', t); time.sleep(wait)
    def until(self, needle, sec=30):
        end = time.time() + sec
        while time.time() < end:
            if needle in self.text(): return time.time() - self.t0
            time.sleep(.05)
        return None
    def session(self):
        # A `!command` makes a session and calls no model.
        self.until('Ask anything', 20) or self.until('/', 5); time.sleep(1)
        self.type('!true'); self.keys('Enter'); return self.until('Context:', 15)
    def click(self, needle, wait=.6):
        for y, l in enumerate(self.screen()):
            if needle in l:
                x = l.index(needle) + 2
                self.type(f'\x1b[<0;{x};{y+1}M', .05); self.type(f'\x1b[<0;{x};{y+1}m', wait); return True
        return False
    def slash(self, t): self.type('/' + t, .8); self.keys('Enter', wait=.8)
    def trace(self):
        if not os.path.exists(self.log): return ''
        return '\n'.join(f'  {int(l.split(" ",1)[0])/1000 - self.t0:6.2f}s {l.split(" ",1)[1].rstrip()}' for l in open(self.log))
    def stop(self): self.tm('kill-session', '-t', self.n)
