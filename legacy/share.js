// 번들메이커 공유: 서버 실행 → ngrok 고정 주소(publicHost)로 터널. 끊기면 10초 후 다시 연결한다.
// 주소가 고정이라 docs/server.json 갱신·push는 하지 않는다. (cloudflared 방식은 tunnelCloudflared로 남겨 둠)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), net = require('net');
const DIR = __dirname, cfg = () => JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf8'));
const LOG = path.join(DIR, 'logs', 'share.log');
fs.mkdirSync(path.dirname(LOG), { recursive: true });
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const port = cfg().port;
log('share.js 시작 pid=' + process.pid);

const listening = () => new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); r(true); }); s.on('error', () => r(false)); });
async function server() {
  if (await listening()) return log('서버가 이미 실행 중입니다');
  const out = fs.openSync(path.join(DIR, 'logs', 'server.log'), 'a');
  const p = spawn(process.execPath, ['server.js'], { cwd: DIR, stdio: ['ignore', out, out], windowsHide: true });
  p.on('exit', (c) => { log('서버 종료 code=' + c + ' → 5초 후 다시 실행'); setTimeout(server, 5000); });
  log('서버 실행 pid=' + p.pid);
}

// ── ngrok (기본) ──
let flag = '--url';
function tunnel() {
  const c = cfg(), host = c.publicHost;
  if (!host) return log('config.json에 publicHost(ngrok 고정 도메인)가 없습니다');
  // 공유 링크(접속 코드 포함)는 파일에만 남기고 콘솔에는 주소만 쓴다
  fs.writeFileSync(path.join(DIR, 'logs', 'share-link.txt'), `https://${host}/?k=${c.accessCode}\n`);
  log('공유 주소: https://' + host + '/ (접속 코드가 붙은 링크는 logs/share-link.txt)');
  const p = spawn(c.ngrokPath || 'ngrok', ['http', `${flag}=${host}`, `127.0.0.1:${port}`, '--log=stdout', '--log-format=json'], { windowsHide: true });
  let ok = false, unknownFlag = false, buf = '';
  const scan = (b) => {
    buf += String(b); const lines = buf.split(/\r?\n/); buf = lines.pop();
    for (const l of lines) {
      if (/unknown flag/i.test(l) && flag === '--url') unknownFlag = true;
      let j = null; try { j = JSON.parse(l); } catch {}
      if (!ok && j && (j.msg === 'started tunnel' || String(j.url || '') === 'https://' + host)) { ok = true; log('터널 연결 성공: https://' + host); }
      if (j && j.lvl === 'eror') log('ngrok 오류: ' + String(j.err || j.msg || '').slice(0, 200));
    }
  };
  p.stdout.on('data', scan); p.stderr.on('data', scan);
  p.on('error', (e) => log('ngrok 실행 실패: ' + e.message));
  p.on('exit', (code) => {
    if (unknownFlag) { flag = '--domain'; log('ngrok가 --url을 몰라 --domain으로 다시 시도합니다'); return setTimeout(tunnel, 1000); }
    log('터널 종료 code=' + code + ' → 10초 후 다시 연결'); setTimeout(tunnel, 10000);
  });
}

// ── cloudflared (예전 방식, 쓰지 않음) ──
function publish(api) {
  const c = cfg(), f = path.join(DIR, 'docs', 'server.json');
  fs.writeFileSync(f, JSON.stringify({ api, code: c.accessCode, updated: new Date().toISOString() }, null, 2) + '\n');
  try {
    execFileSync('git', ['add', 'docs/server.json'], { cwd: DIR, stdio: 'pipe' });
    execFileSync('git', ['commit', '-m', 'update server url'], { cwd: DIR, stdio: 'pipe' });
    execFileSync('git', ['push'], { cwd: DIR, stdio: 'pipe', timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } });
    log('server.json 갱신·push 완료: ' + api);
  } catch (e) { log('server.json push 실패: ' + String(e.stderr || e.message).trim().slice(-200)); }
}
function tunnelCloudflared() {
  const p = spawn(cfg().cloudflaredPath || 'cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`, '--http-host-header', `127.0.0.1:${port}`], { windowsHide: true });
  let done = false;
  const scan = (b) => { const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(b)); if (m && !done) { done = true; log('터널 주소: ' + m[0]); publish(m[0]); } };
  p.stdout.on('data', scan); p.stderr.on('data', scan);
  p.on('exit', (c) => { log('터널 종료 code=' + c + ' → 10초 후 다시 연결'); setTimeout(tunnelCloudflared, 10000); });
}
exports.tunnelCloudflared = tunnelCloudflared;

(async () => { await server(); tunnel(); })();
