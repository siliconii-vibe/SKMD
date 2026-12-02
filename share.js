// github.io 공유: 서버 실행 → cloudflared 터널 → docs/server.json 갱신 후 push. 터널이 끊기면 다시 켜고 다시 갱신한다.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), net = require('net');
const DIR = __dirname, cfg = () => JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf8'));
const LOG = path.join(DIR, 'logs', 'share.log');
fs.mkdirSync(path.dirname(LOG), { recursive: true });
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const port = cfg().port;

const listening = () => new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); r(true); }); s.on('error', () => r(false)); });
async function server() {
  if (await listening()) return log('서버가 이미 실행 중입니다');
  const out = fs.openSync(path.join(DIR, 'logs', 'server.log'), 'a');
  const p = spawn(process.execPath, ['server.js'], { cwd: DIR, stdio: ['ignore', out, out], windowsHide: true });
  p.on('exit', (c) => { log('서버 종료 code=' + c + ' → 5초 후 다시 실행'); setTimeout(server, 5000); });
  log('서버 실행 pid=' + p.pid);
}
function publish(api) {
  const c = cfg(), f = path.join(DIR, 'docs', 'server.json');
  fs.writeFileSync(f, JSON.stringify({ api, code: c.accessCode, updated: new Date().toISOString() }, null, 2) + '\n');
  try {
    execFileSync('git', ['add', 'docs/server.json'], { cwd: DIR, stdio: 'pipe' });
    execFileSync('git', ['commit', '-m', 'update server url'], { cwd: DIR, stdio: 'pipe' });
    execFileSync('git', ['push'], { cwd: DIR, stdio: 'pipe', timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } });
    log('server.json 갱신·push 완료: ' + api);
  } catch (e) { log('server.json push 실패 (GitHub 로그인 확인 필요): ' + String(e.stderr || e.message).trim().slice(-200)); }
}
function tunnel() {
  const bin = cfg().cloudflaredPath || 'cloudflared';
  const p = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`, '--http-host-header', `127.0.0.1:${port}`], { windowsHide: true });
  let done = false;
  const scan = (b) => { const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(b)); if (m && !done) { done = true; log('터널 주소: ' + m[0]); publish(m[0]); } };
  p.stdout.on('data', scan); p.stderr.on('data', scan);
  p.on('error', (e) => log('cloudflared 실행 실패: ' + e.message));
  p.on('exit', (c) => { log('터널 종료 code=' + c + ' → 10초 후 다시 연결'); setTimeout(tunnel, 10000); });
}
(async () => { await server(); tunnel(); })();
