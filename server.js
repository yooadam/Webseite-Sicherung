// Server für die Webseite von Adam J. O.
//
//   npm start         Zum Arbeiten. Die Seite lädt sich bei jeder Änderung selbst neu.
//   npm run online    Online-Modus mit Tunnel (siehe tunnel.js).
//
// Eingebaut:
//   - Sicherheits-Header (schützen vor fremden Skripten, Einbetten und weitergegebenen Links)
//   - Das Kontaktformular (/api/contact) mit Spam-Schutz.
//     Nachrichten landen in daten/nachrichten.jsonl, ansehen mit: npm run nachrichten
//   - Ausgeliefert wird nur, was ausdrücklich erlaubt ist (nie .env, daten, .git, Server-Dateien)

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

try { process.loadEnvFile(path.join(__dirname, '.env')); } catch (e) { /* ohne .env ist das okay */ }

const PORT = Number(process.env.PORT) || 8000;
const HOST = process.env.HOST || '127.0.0.1';      // nur dieser Rechner: VS Code bzw. der Tunnel holen die Seite ab
const ONLINE = process.env.ONLINE === '1' || process.env.NUR_FORMULAR === '1';   // Online-Modus: kein Neu-Laden, dafür Zwischenspeicher
const ONLY_FORM = process.env.NUR_FORMULAR === '1';  // liefert nach außen NUR das Kontaktformular aus (Seite liegt bei GitHub Pages)
// Webseiten, die dem Formular Nachrichten schicken dürfen, z. B. https://dein-name.github.io (mehrere mit Komma)
const ALLOWED_SITES = new Set(String(process.env.ERLAUBTE_SEITE || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean));
const ROOT = __dirname;
const DATA_DIR = process.env.DATEN_ORDNER ? path.resolve(process.env.DATEN_ORDNER) : path.join(ROOT, 'daten');   // DATEN_ORDNER nur für Tests
const DATA_FILE = path.join(DATA_DIR, 'nachrichten.jsonl');


/* 1. Was darf ausgeliefert werden? ---------------------------------------- */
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
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

// Nur diese Pfade gibt es für Besucher. Alles andere ist 404.
function resolvePublic(rel) {
  rel = rel.replace(/^\/+/, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const allowed =
    /^(en\/)?[a-z0-9-]+\.html$/.test(rel) ||                                                  // Seiten (de und en)
    /^(style\.css|script\.js|boot\.js)$/.test(rel) ||                                         // Stil und Skripte
    /^(bilder|schriften)\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.(svg|png|jpe?g|webp|avif|ico|woff2)$/.test(rel);
  if (!allowed) return null;
  const file = path.join(ROOT, rel);
  return file.startsWith(ROOT + path.sep) ? file : null;
}


/* 2. Sicherheits-Header --------------------------------------------------- */
const CSP = [
  "default-src 'none'",
  "img-src 'self'",
  "style-src 'self'",
  "script-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join('; ');

const isLoopback = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');

// Kommt die Anfrage über HTTPS? (Den Tunnel erkennen wir daran, dass er von diesem Rechner aus anfragt.)
const isHttps = (req) =>
  Boolean(req.socket.encrypted) ||
  (isLoopback(req) && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');

function baseHeaders(req) {
  const headers = {
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',                    // der (geheime) Link wird nicht an andere Seiten weitergegeben
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet'   // Suchmaschinen sollen die Seite nicht aufnehmen
  };
  if (isHttps(req)) headers['Strict-Transport-Security'] = 'max-age=15552000';
  return headers;
}

// Adresse dieser Seite, z. B. https://dein-name.ngrok-free.app (für die Vorschau-Karte beim Teilen).
// Der Tunnel meldet sich von diesem Rechner aus. Nur dann vertrauen wir dem Header "X-Forwarded-Host".
function originOf(req) {
  const candidate = String((isLoopback(req) && req.headers['x-forwarded-host']) || req.headers.host || '').split(',')[0].trim();
  const host = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(candidate) ? candidate : `localhost:${PORT}`;
  return `${isHttps(req) ? 'https' : 'http'}://${host}`;
}

// Die echte Adresse des Besuchers (hinter dem Tunnel steht sie im Header "X-Forwarded-For").
// Wir nehmen den letzten Eintrag: den hat der Tunnel selbst ergänzt, den kann kein Besucher fälschen.
function clientIp(req) {
  if (isLoopback(req)) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean).pop();
    if (forwarded && /^[0-9a-f:.]{3,45}$/i.test(forwarded)) return forwarded;
  }
  return req.socket.remoteAddress || 'unbekannt';
}


/* 3. Antworten senden ----------------------------------------------------- */
const zipCache = new Map();

function encode(req, body, type, key) {
  if (!ONLINE || body.length < 600 || !/^(text\/|image\/svg\+xml)/.test(type)) return { body, encoding: null };
  const accept = String(req.headers['accept-encoding'] || '');
  const encoding = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;
  if (!encoding) return { body, encoding: null };
  const cacheKey = `${key}|${encoding}`;
  let out = zipCache.get(cacheKey);
  if (!out) {
    out = encoding === 'br'
      ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
      : zlib.gzipSync(body, { level: 6 });
    if (zipCache.size > 200) zipCache.clear();
    zipCache.set(cacheKey, out);
  }
  return { body: out, encoding };
}

function send(req, res, status, body, headers = {}) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);
  res.writeHead(status, { ...baseHeaders(req), 'Content-Length': buffer.length, ...headers });
  res.end(req.method === 'HEAD' ? undefined : buffer);
}
const sendText = (req, res, status, text, headers = {}) =>
  send(req, res, status, text, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
const sendJson = (req, res, status, data, extra = {}) =>
  send(req, res, status, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });

async function serveFile(req, res, file) {
  let stat;
  try { stat = await fs.promises.stat(file); } catch (e) { return sendText(req, res, 404, '404 – Diese Seite gibt es nicht.'); }
  if (!stat.isFile()) return sendText(req, res, 404, '404 – Diese Seite gibt es nicht.');

  const ext = path.extname(file).toLowerCase();
  const type = TYPES[ext] || 'application/octet-stream';
  const rel = path.relative(ROOT, file);
  const isHtml = ext === '.html';
  let body = await fs.promises.readFile(file);
  let validator = '';

  if (isHtml) {
    const origin = originOf(req);
    let html = body.toString('utf8').replaceAll('__ORIGIN__', origin).replaceAll('__FORMULAR__', '/api/contact');
    if (!ONLINE) html = html.replace('</body>', '<script src="/__reload.js"></script></body>');
    body = Buffer.from(html);
    validator = `${origin}|${stat.mtimeMs}`;
  }

  const cache = !ONLINE ? 'no-store' : /^(bilder|schriften)\//.test(rel) ? 'public, max-age=86400' : 'no-cache';
  const headers = { 'Content-Type': type, 'Cache-Control': cache };

  // Wiederholte Besuche: ETag, damit nur geänderte Dateien neu geladen werden
  if (ONLINE && !isHtml) {
    const etag = `W/"${stat.size}-${Math.round(stat.mtimeMs)}"`;
    headers.ETag = etag;
    if (req.headers['if-none-match'] === etag) return send(req, res, 304, '', { ETag: etag, 'Cache-Control': cache });
  }

  const encoded = encode(req, body, type, `${rel}|${stat.mtimeMs}|${validator}`);
  if (encoded.encoding) { headers['Content-Encoding'] = encoded.encoding; headers.Vary = 'Accept-Encoding'; }
  send(req, res, 200, encoded.body, headers);
}


/* 4. Kontaktformular ------------------------------------------------------ */
const TOPICS = { hallo: 'Einfach hallo sagen', job: 'Praktikum, Job oder Werkstudent', projekt: 'Projekt oder Idee', austausch: 'Austausch und Tipps' };
const hits = new Map();             // Anfragen pro Besucher (nur im Arbeitsspeicher, wird nicht gespeichert)
let daySlot = '', dayCount = 0;     // Obergrenze pro Tag, falls jemand die Seite flutet
const MAX_PER_VISITOR = 5, WINDOW_MS = 15 * 60 * 1000, MAX_PER_DAY = 200, MAX_FILE_BYTES = 5 * 1024 * 1024;

function tooManyRequests(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_VISITOR) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}
setInterval(() => { const now = Date.now(); for (const [ip, list] of hits) if (!list.some((t) => now - t < WINDOW_MS)) hits.delete(ip); }, 10 * 60 * 1000).unref();

// Entfernt Steuerzeichen und kürzt, damit nichts Seltsames im Postfach landet
function clean(value, max) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u2028\u2029]/g, '')
    .trim()
    .slice(0, max);
}

function readBody(req, limit = 8 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) { reject(new Error('zu groß')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleContact(req, res) {
  // Wer darf hierher schreiben? Diese Seite selbst, und deine Seite bei GitHub Pages (ERLAUBTE_SEITE).
  const origin = req.headers.origin;
  const crossOk = Boolean(origin && ALLOWED_SITES.has(origin));
  const cors = crossOk ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
  const reply = (status, data) => sendJson(req, res, status, data, cors);

  // Vorab-Frage des Browsers ("darf diese Seite dir schreiben?"), bevor er die Nachricht wirklich schickt
  if (req.method === 'OPTIONS') {
    if (!crossOk) return reply(403, { ok: false });
    return send(req, res, 204, '', {
      ...cors,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600',
      'Cache-Control': 'no-store'
    });
  }

  if (req.method !== 'POST') return reply(405, { ok: false });
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) {
    return sendText(req, res, 415, 'Bitte JavaScript aktivieren oder mir auf LinkedIn schreiben.');
  }

  // Alle anderen Webseiten sind ausgesperrt (sie könnten sonst heimlich Nachrichten schicken)
  const site = req.headers['sec-fetch-site'];
  const fromThisSite = !origin || origin === originOf(req);
  if (!(fromThisSite || crossOk) || (site && site !== 'same-origin' && !crossOk)) return reply(403, { ok: false });

  const ip = clientIp(req);
  const today = new Date().toISOString().slice(0, 10);
  if (daySlot !== today) { daySlot = today; dayCount = 0; }
  if (tooManyRequests(ip) || dayCount >= MAX_PER_DAY) return reply(429, { ok: false });

  let data;
  try { data = JSON.parse(await readBody(req)); } catch (e) { return reply(400, { ok: false }); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return reply(400, { ok: false });

  // Spam-Erkennung: Falle ausgefüllt oder zu schnell abgeschickt. Bots bekommen "ok", damit sie es nicht anpassen.
  const trap = clean(data.website, 100);
  const seconds = Number(data.t);
  if (trap || !Number.isFinite(seconds) || seconds < 3000) return reply(200, { ok: true });

  const entry = {
    id: crypto.randomUUID(),
    zeit: new Date().toISOString(),
    name: clean(data.name, 80),
    email: clean(data.email, 120).toLowerCase(),
    thema: clean(data.thema, 20),
    nachricht: clean(data.nachricht, 2000),
    sprache: data.lang === 'en' ? 'en' : 'de'
  };
  const valid =
    entry.name.length >= 2 &&
    /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(entry.email) &&
    Object.hasOwn(TOPICS, entry.thema) &&
    entry.nachricht.length >= 10;
  if (!valid) return reply(422, { ok: false });

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    if (fs.existsSync(DATA_FILE) && fs.statSync(DATA_FILE).size > MAX_FILE_BYTES) return reply(503, { ok: false });
    fs.appendFileSync(DATA_FILE, JSON.stringify(entry) + '\n', { mode: 0o600 });
  } catch (e) {
    console.error('Nachricht konnte nicht gespeichert werden:', e.message);
    return reply(500, { ok: false });
  }
  dayCount += 1;
  console.log(`\n  Neue Nachricht von ${entry.name} (${TOPICS[entry.thema]}). Ansehen mit: npm run nachrichten\n`);
  reply(200, { ok: true });
}


/* 5. Der Server ----------------------------------------------------------- */
const reloadClients = new Set();

const server = http.createServer(async (req, res) => {
  try {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch (e) { return sendText(req, res, 400, 'Ungültige Adresse'); }

    if (pathname === '/api/contact') return await handleContact(req, res);

    if (ONLY_FORM) {   // nach außen gibt es nur das Formular, sonst nichts
      if (pathname === '/' && (req.method === 'GET' || req.method === 'HEAD')) return sendText(req, res, 200, 'Formular-Server läuft.');
      return sendText(req, res, 404, '404');
    }

    if (!ONLINE && pathname === '/__reload') {          // nur beim Arbeiten: "Datei geändert, bitte neu laden"
      res.writeHead(200, { ...baseHeaders(req), 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('retry: 1000\n\n');
      reloadClients.add(res);
      req.on('close', () => reloadClients.delete(res));
      return;
    }
    if (!ONLINE && pathname === '/__reload.js') {
      return send(req, res, 200, 'new EventSource("/__reload").onmessage = function () { location.reload(); };',
        { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' });
    }

    if (pathname === '/en') return send(req, res, 301, '', { Location: '/en/' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(req, res, 405, 'Nicht erlaubt', { Allow: 'GET, HEAD' });

    const file = resolvePublic(pathname);
    if (!file) return sendText(req, res, 404, '404 – Diese Seite gibt es nicht.');
    await serveFile(req, res, file);
  } catch (error) {
    console.error('Fehler:', error.message);
    if (!res.headersSent) sendText(req, res, 500, 'Da ist etwas schiefgegangen.');
    else res.end();
  }
});

server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.keepAliveTimeout = 5000;
server.maxHeadersCount = 60;
server.on('clientError', (err, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); });

// Beim Arbeiten: Dateien beobachten und dem Browser Bescheid sagen
if (!ONLINE) {
  let timer;
  try {
    fs.watch(ROOT, { recursive: true }, (event, filename) => {
      if (!filename || /(^|[\\/])(\.git|node_modules|daten|werkzeuge)([\\/]|$)/.test(filename)) return;
      if (!TYPES[path.extname(filename).toLowerCase()]) return;
      clearTimeout(timer);
      timer = setTimeout(() => reloadClients.forEach((client) => client.write('data: reload\n\n')), 80);
    });
  } catch (e) {
    console.log('Hinweis: Automatisches Neuladen ist hier nicht möglich – lade die Seite mit F5 neu.');
  }
}

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') console.error(`\n  Port ${PORT} ist schon belegt. Läuft die Seite vielleicht schon in einem anderen Terminal?\n`);
  else console.error('Server-Fehler:', error.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  if (ONLINE) {
    console.log(`  Online-Modus läuft auf Port ${PORT} (nur für den Tunnel).`);
  } else {
    console.log(`\n  Deine Seite läuft:  http://localhost:${PORT}`);
    console.log(`  In VS Code: unten auf "Ports" klicken und Port ${PORT} im Browser öffnen.`);
    console.log('  Beenden mit Strg + C.\n');
  }
});
