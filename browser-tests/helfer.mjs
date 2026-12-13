// Gemeinsame Hilfen für die Browser-Tests. Starten und Aufräumen machen die Tests selbst.
// Einmal vorbereiten:  npm install --no-save playwright-core axe-core
// Als Browser wird dein installiertes Google Chrome benutzt. Anderer Browser: CHROMIUM_PFAD=/Pfad/zum/Programm setzen.

import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-test-'));
export const tmp = (name) => path.join(TMP, name);
export const require = createRequire(import.meta.url);

const cleanups = [];
export const onCleanup = (fn) => cleanups.push(fn);
export async function cleanup() {
  for (const fn of cleanups.reverse()) { try { await fn(); } catch (e) { /* egal */ } }
  fs.rmSync(TMP, { recursive: true, force: true });
}

export async function launch() {
  const options = process.env.CHROMIUM_PFAD ? { executablePath: process.env.CHROMIUM_PFAD, args: ['--no-sandbox'] } : { channel: 'chrome' };
  const browser = await chromium.launch(options);
  onCleanup(() => browser.close());
  return browser;
}

let failures = 0;
let total = 0;
export const check = (ok, name, detail = '') => { total += 1; if (!ok) failures += 1; console.log(`  ${ok ? 'OK    ' : 'FEHLER'} ${name}${!ok && detail ? `  -> ${detail}` : ''}`); };
export const finish = async () => {
  console.log(`\n${failures === 0 ? 'ALLES OK' : `${failures} FEHLER`} (${total} Prüfungen)`);
  await cleanup();
  process.exit(failures ? 1 : 0);
};

export const freePort = () => new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });

async function waitFor(url) {
  for (let i = 0; i < 80; i += 1) {
    try { const r = await fetch(url); if (r.status < 500) return; } catch (e) { /* noch nicht da */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server nicht erreichbar: ${url}`);
}

// Der Server wie beim Arbeiten (mit Entwürfen) oder wie hinter dem Tunnel (online = true)
export async function startServer({ online = false } = {}) {
  const port = await freePort();
  const data = fs.mkdtempSync(path.join(TMP, 'daten-'));
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port), DATEN_ORDNER: data, ...(online ? { ONLINE: '1' } : {}) }, stdio: 'ignore' });
  onCleanup(() => child.kill());
  await waitFor(`http://127.0.0.1:${port}/`);
  return `http://127.0.0.1:${port}`;
}

// Der fertige Bau für GitHub Pages, ausgeliefert von einem schlichten Dateiserver (ohne eigene Header, wie GitHub Pages)
export async function startStaticBuild() {
  const { build } = require(path.join(ROOT, 'bauen.js'));
  const out = fs.mkdtempSync(path.join(TMP, 'docs-'));
  build({ BAU_ORDNER: out, GITHUB_REPO: 'Test/browser-test', NGROK_DOMAIN: 'name-1.ngrok-free.app' });
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.vcf': 'text/vcard' };
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(out, rel);
    if (!file.startsWith(out + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  const port = await freePort();
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  onCleanup(() => server.close());
  return `http://127.0.0.1:${port}`;
}

// Ein "fremder" Server, der jede Anfrage zählt. Kommt dort nichts an, ist nichts rausgegangen.
export async function startForeignServer() {
  const hits = [];
  const server = http.createServer((req, res) => { hits.push(`${req.method} ${req.url}`); res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }); res.end('x'); });
  server.on('upgrade', (req, socket) => { hits.push(`UPGRADE ${req.url}`); socket.destroy(); });
  const port = await freePort();
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  onCleanup(() => server.close());
  return { hits, origin: `http://127.0.0.1:${port}` };
}

// Eine Browser-Sitzung mit eigener Konsolen-Aufzeichnung
export async function newPage(browser, options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true, ...options.context });
  if (options.init) await ctx.addInitScript(options.init);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text().slice(0, 220)}`); });
  page.on('pageerror', (e) => logs.push(`SEITENFEHLER: ${e.message}`));
  return { ctx, page, logs };
}

export const todayIn = (page) => page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
export const stored = (page) => page.evaluate(() => { const raw = localStorage.getItem('adamjo.notizbuch.v1'); return raw ? JSON.parse(raw) : null; });
export const stat = (page, name) => page.locator(`[data-nb-stat="${name}"]`).innerText();

export async function addContact(page, c = {}) {
  await page.locator('[data-nb-add]').first().click();
  await page.fill('#nb-first', c.first ?? '');
  await page.fill('#nb-last', c.last ?? '');
  if (c.title !== undefined) await page.fill('#nb-title', c.title);
  if (c.salutation) await page.selectOption('#nb-salutation', c.salutation);
  if (c.type) await page.selectOption('#nb-type', c.type);
  if (c.place !== undefined) await page.fill('#nb-place', c.place);
  if (c.topic !== undefined) await page.fill('#nb-topic', c.topic);
  if (c.next !== undefined) await page.fill('#nb-next', c.next);
  if (c.notes !== undefined) await page.fill('#nb-notes', c.notes);
  if (c.due !== undefined) await page.fill('#nb-due', c.due);
  await page.locator('[data-nb-form] button[type=submit]').click();
  await page.waitForTimeout(250);
}
