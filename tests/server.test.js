// Tests für den Server im Online-Modus (so, wie er hinter dem Tunnel läuft): Sicherheits-Header, gesperrte Pfade, Audio in Teilen.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const AUDIO = path.join(ROOT, 'audio', 'zz-test-ton.mp3');
const FRAME = Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(413)]);       // ein stiller MP3-Abschnitt
const MP3 = Buffer.concat(Array.from({ length: 40 }, () => FRAME));                             // 16680 Byte, etwa eine Sekunde

let child;
let port;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daten-test-'));

function cleanup() {
  try { fs.rmSync(AUDIO, { force: true }); } catch (e) { /* egal */ }
  try { fs.rmdirSync(path.join(ROOT, 'audio')); } catch (e) { /* war nicht leer oder nicht da */ }
  fs.rmSync(dataDir, { recursive: true, force: true });
}
process.on('exit', cleanup);

function freePort() {
  return new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
}

// Rohe Anfrage: so, wie sie ankommt, ohne dass ein Programm den Pfad vorher "aufräumt"
function raw(requestPath, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: requestPath, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

test.before(async () => {
  fs.mkdirSync(path.dirname(AUDIO), { recursive: true });
  fs.writeFileSync(AUDIO, MP3);
  port = await freePort();
  child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port), ONLINE: '1', DATEN_ORDNER: dataDir }, stdio: 'ignore' });
  for (let i = 0; i < 60; i += 1) {
    try { await raw('/'); return; } catch (e) { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('Der Server ist nicht gestartet.');
});
test.after(() => { if (child) child.kill(); cleanup(); });


test('Sicherheits-Header auf jeder Antwort, keine Cookies', async () => {
  for (const p of ['/', '/en/', '/notizbuch.html', '/style.css', '/nicht-da.html', '/.env']) {
    const r = await raw(p);
    assert.equal(r.headers['x-content-type-options'], 'nosniff', p);
    assert.equal(r.headers['referrer-policy'], 'no-referrer', p);
    assert.equal(r.headers['x-frame-options'], 'DENY', p);
    assert.match(r.headers['content-security-policy'], /frame-ancestors 'none'/, p);
    assert.match(r.headers['permissions-policy'], /microphone=\(\)/, p);
    assert.match(r.headers['x-robots-tag'], /noindex/, p);
    assert.equal(r.headers['set-cookie'], undefined, `${p}: setzt ein Cookie`);
  }
});

test('Jede Seite bekommt ihre eigene Regel: Werkzeug-Seiten dürfen nichts senden', async () => {
  const strict = (await raw('/notizbuch.html')).headers['content-security-policy'];
  assert.match(strict, /connect-src 'none'/);
  assert.match(strict, /form-action 'none'/);
  const home = (await raw('/')).headers['content-security-policy'];
  assert.match(home, /connect-src 'self'/);
  assert.match((await raw('/en/notizbuch.html')).headers['content-security-policy'], /connect-src 'none'/);
});

test('im Online-Modus gibt es kein Neu-Laden-Skript und keine Entwürfe', async () => {
  const page = (await raw('/notizbuch.html')).body.toString();
  assert.ok(!page.includes('__reload'));
  assert.equal((await raw('/__reload.js')).status, 404);
  assert.equal((await raw('/__reload.gif')).status, 404);
});

test('im Online-Modus kommen nur geprüfte Sprachen vor, nie die Entwürfe der Arbeitsansicht', async () => {
  const page = (await raw('/notizbuch.html')).body.toString();
  assert.ok(!page.includes('السيد') && !page.includes('Estimad'), 'kein Entwurfstext');
  assert.deepEqual(Object.keys(JSON.parse(page.match(/id="nb-vorlagen">([\s\S]*?)<\/script>/)[1])), ['de', 'en']);
  assert.ok(!page.includes('draft-banner'));
  assert.match(page, /auf Deutsch und Englisch\./);
  const home = (await raw('/')).body.toString();
  assert.ok(!home.includes('hreflang="es"') && !home.includes('hreflang="ar"'));
});

test('gesperrte Pfade und Pfad-Tricks ergeben 404 (oder 400), nie Inhalt', async () => {
  const tricks = ['/.env', '/server.js', '/seiten.js', '/einstellungen.json', '/texte/de.json', '/texte/vorlagen.json', '/vorlagen/start.js', '/package.json',
    '/README.md', '/tests/server.test.js', '/.git/config', '/node_modules/@ngrok/ngrok/package.json', '/daten/nachrichten.jsonl',
    '/../server.js', '/%2e%2e/server.js', '/..%2fserver.js', '/%2e%2e%2fserver.js', '/audio/..%2f..%2fserver.js', '/bilder/%2e%2e/.env', '/bilder/..%2f.env',
    '//etc/passwd', '/index.html%00.js', '/%2eenv', '/audio/zz-test-ton.mp3/../../server.js', '/schriften/..\\..\\server.js', '/es/index.html', '/ar/index.html', '/%', '/%zz'];
  for (const p of tricks) {
    const r = await raw(p);
    assert.ok([400, 404].includes(r.status), `${p} -> ${r.status}`);
    assert.ok(!/require\('http'\)|NGROK|github_pat/.test(r.body.toString()), `${p}: Inhalt ausgeliefert`);
  }
});

test('andere Methoden werden abgelehnt', async () => {
  assert.equal((await raw('/', { method: 'POST' })).status, 405);
  assert.equal((await raw('/notizbuch.html', { method: 'DELETE' })).status, 405);
  assert.equal((await raw('/style.css', { method: 'PUT' })).status, 405);
  const head = await raw('/notizbuch.html', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
});

test('Audio wird in Teilen ausgeliefert (nötig für Safari und zum Vor- und Zurückspulen)', async () => {
  const size = MP3.length;
  const full = await raw('/audio/zz-test-ton.mp3');
  assert.equal(full.status, 200);
  assert.equal(full.headers['accept-ranges'], 'bytes');
  assert.equal(full.headers['content-type'], 'audio/mpeg');
  assert.equal(Number(full.headers['content-length']), size);
  assert.ok(full.body.equals(MP3));

  const range = async (value) => raw('/audio/zz-test-ton.mp3', { headers: { Range: value } });
  let r = await range('bytes=0-99');
  assert.equal(r.status, 206);
  assert.equal(r.headers['content-range'], `bytes 0-99/${size}`);
  assert.ok(r.body.equals(MP3.subarray(0, 100)));
  r = await range('bytes=100-');
  assert.equal(r.status, 206);
  assert.equal(r.headers['content-range'], `bytes 100-${size - 1}/${size}`);
  assert.ok(r.body.equals(MP3.subarray(100)));
  r = await range('bytes=-50');
  assert.equal(r.status, 206);
  assert.ok(r.body.equals(MP3.subarray(size - 50)));
  r = await range(`bytes=${size - 10}-999999`);
  assert.equal(r.status, 206);
  assert.equal(r.headers['content-range'], `bytes ${size - 10}-${size - 1}/${size}`);

  for (const bad of [`bytes=${size}-`, 'bytes=99999999999999999999-', 'bytes=5-2', 'bytes=abc', 'bytes=-', 'bytes=-0', 'bytes=0-1-2', 'items=0-5']) {
    r = await range(bad);
    assert.equal(r.status, 416, bad);
    assert.equal(r.headers['content-range'], `bytes */${size}`, bad);
  }
  r = await range('bytes=0-1,5-6');
  assert.equal(r.status, 200, 'mehrere Bereiche werden ignoriert');
  assert.equal(r.body.length, size);

  const head = await raw('/audio/zz-test-ton.mp3', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
  assert.equal(Number(head.headers['content-length']), size);
});

test('das Formular nimmt weiterhin nur JSON von der eigenen Seite an', async () => {
  const r = await raw('/api/contact', { method: 'POST', headers: { 'Content-Type': 'text/plain' } });
  assert.equal(r.status, 415);
  const foreign = await raw('/api/contact', { method: 'OPTIONS', headers: { Origin: 'https://boese.example', 'Access-Control-Request-Method': 'POST' } });
  assert.equal(foreign.status, 403);
  assert.equal(foreign.headers['access-control-allow-origin'], undefined);
});
