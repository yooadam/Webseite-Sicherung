// Kleiner Entwicklungs-Server für deine Webseite.
// Start:  npm start   (oder: node server.js)
// Danach in VS Code unten auf "Ports" klicken und Port 8000 im Browser öffnen.
//
// Zwei Dinge sind eingebaut:
//  1. Die Seite lädt sich automatisch neu, sobald du eine Datei speicherst.
//  2. Geheime Dateien (.env, .git, ...) werden NIE ausgeliefert.

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8000;
const HOST = process.env.HOST || '127.0.0.1';   // nur dieser Rechner (VS Code leitet den Port zu dir weiter)
const ROOT = __dirname;

// Nur diese Dateitypen dürfen raus. Alles andere gibt es für den Browser nicht.
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

const clients = new Set();
const RELOAD_SNIPPET = '<script>new EventSource("/__reload").onmessage=function(){location.reload()}</script>';

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  // Kanal, über den der Browser erfährt: "Datei geändert, bitte neu laden"
  if (pathname === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write('retry: 1000\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  let relative;
  try { relative = decodeURIComponent(pathname); } catch { return send(res, 400, 'Ungültige Adresse'); }
  if (relative.endsWith('/')) relative += 'index.html';

  const file = path.join(ROOT, relative);
  const ext = path.extname(file).toLowerCase();
  const hidden = relative.split('/').some((part) => part.startsWith('.') || part === 'node_modules');
  const allowed = file.startsWith(ROOT + path.sep) && !hidden && TYPES[ext] && path.basename(file) !== 'server.js';

  if (!allowed) return send(res, 404, '404 – Diese Datei gibt es nicht.', { 'Content-Type': 'text/plain; charset=utf-8' });

  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, '404 – Diese Datei gibt es nicht.', { 'Content-Type': 'text/plain; charset=utf-8' });
    if (ext === '.html') data = Buffer.from(data.toString('utf8').replace('</body>', `${RELOAD_SNIPPET}</body>`));
    send(res, 200, data, { 'Content-Type': TYPES[ext] });
  });
});

// Dateien beobachten und dem Browser Bescheid sagen
let timer;
try {
  fs.watch(ROOT, { recursive: true }, (event, filename) => {
    if (!filename || /(^|[\\/])(\.git|node_modules)([\\/]|$)/.test(filename)) return;
    if (!TYPES[path.extname(filename).toLowerCase()]) return;
    clearTimeout(timer);
    timer = setTimeout(() => clients.forEach((res) => res.write('data: reload\n\n')), 80);
  });
} catch (e) {
  console.log('Hinweis: Automatisches Neuladen ist hier nicht möglich – lade die Seite mit F5 neu.');
}

server.listen(PORT, HOST, () => {
  console.log(`\n  Deine Seite läuft:  http://localhost:${PORT}`);
  console.log('  In VS Code: unten auf "Ports" klicken und Port ' + PORT + ' im Browser öffnen.');
  console.log('  Beenden mit Strg + C.\n');
});
