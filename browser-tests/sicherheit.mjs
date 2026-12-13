// Browser-Test: Beweist im echten Browser, dass die Werkzeug-Seite nichts senden kann.
// Zwölf Angriffsarten werden versucht. Ein "fremder" Server zählt, was bei ihm ankommt: Es muss 0 sein.
// Geprüft wird (1) der Server wie hinter dem Tunnel und (2) der fertige Bau wie bei GitHub Pages (Regel als Meta-Tag).
// Aufruf:  node browser-tests/sicherheit.mjs
import fs from 'node:fs';
import { launch, check, finish, startServer, startStaticBuild, startForeignServer, newPage as newPageRaw, todayIn, addContact, tmp } from './helfer.mjs';

const browser = await launch();
const newPage = (b, options) => newPageRaw(b, options);

// Eine Sicherung zum Wiederherstellen, damit auch das Laden einer Datei benutzt wird
fs.writeFileSync(tmp('backup.json'), JSON.stringify({ v: 1, me: '', contacts: [{ first: 'Aus', last: 'Datei' }] }));

async function sicherheit(BASE) {
  console.log(`\n== Sicherheit im Browser (${BASE}) ==`);
  const host = new URL(BASE).host;
  const foreign = await startForeignServer();
  const FOREIGN = foreign.origin;
  const { ctx, page, logs } = await newPage(browser, { init: () => { window.__v = []; document.addEventListener('securitypolicyviolation', (e) => window.__v.push({ d: e.violatedDirective, u: e.blockedURI })); } });
  const requests = [];
  let loaded = false;
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url())) requests.push({ url: r.url(), method: r.method(), afterLoad: loaded, body: r.postData() }); });
  const response = await page.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  loaded = true;
  const headerPolicy = response.headers()['content-security-policy'] || '';
  const metaPolicy = await page.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  const policy = headerPolicy || metaPolicy;
  check(/connect-src 'none'/.test(policy) && /form-action 'none'/.test(policy) && /default-src 'none'/.test(policy), `Regel der Seite: ${headerPolicy ? 'Header' : 'Meta-Tag'} mit connect-src 'none'`, policy);

  // normale Benutzung mit auffälligen Eingaben, damit man sie in jeder Anfrage wiederfinden würde
  const secret = 'GEHEIMER-TESTNAME-4711';
  await page.locator('[data-nb-examples]').click();
  await addContact(page, { first: secret, last: 'Lokal', topic: 'GEHEIMES-THEMA-4711', due: await todayIn(page) });
  await page.locator('[data-action="message"]').first().click();
  await page.waitForTimeout(300);
  await page.selectOption('#nb-msg-lang', 'en');
  await page.fill('#nb-msg-me', 'GEHEIMER-ABSENDER-4711');
  await page.click('[data-nb-copy="text"]');
  await page.keyboard.press('Escape');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-nb-backup]').click()]);
  await download.path();
  await page.setInputFiles('[data-nb-file]', tmp('backup.json'));
  await page.waitForTimeout(500);

  const outside = requests.filter((r) => new URL(r.url).host !== host);
  check(outside.length === 0, 'alle Anfragen gehen nur an die eigene Seite', outside.map((r) => r.url).join(', '));
  const late = requests.filter((r) => r.afterLoad);
  const onlyOwnFiles = late.every((r) => r.method === 'GET' && !new URL(r.url).search && /^\/(bilder|schriften)\/[\w.-]+$/.test(new URL(r.url).pathname));
  check(onlyOwnFiles, 'nach dem Laden: höchstens eigene Bild- und Schriftdateien, nie mit Parametern', late.map((r) => `${r.method} ${r.url}`).join(', '));
  check(requests.every((r) => r.method === 'GET' && r.body === null), 'es gibt keine einzige Anfrage mit Daten (kein POST, kein Inhalt)');
  const everything = JSON.stringify(requests);
  check(!/4711|GEHEIM/i.test(everything), 'keine Eingabe taucht in irgendeiner Anfrage auf');
  check((await ctx.cookies()).length === 0 && (await page.evaluate(() => document.cookie)) === '', 'keine Cookies');

  // Gegenprobe: Eine Seite ohne Schutzregel erreicht den fremden Server. Er zählt also tatsächlich.
  const control = await ctx.newPage(browser);
  await control.goto(`${FOREIGN}/gegenprobe`);
  check(foreign.hits.length === 1, 'Gegenprobe: der fremde Server zählt eine normale Anfrage', foreign.hits.join(','));
  await control.close();
  foreign.hits.length = 0;

  // Angriffsversuche aus der Seite heraus: Der Browser muss jeden blockieren und als Regelverstoß melden
  const wanted = {
    'fetch zu fremder Adresse': 'connect-src', 'fetch zur eigenen Seite': 'connect-src', XMLHttpRequest: 'connect-src', sendBeacon: 'connect-src',
    WebSocket: 'connect-src', EventSource: 'connect-src', 'Bild von außen': 'img-src', 'Skript von außen': 'script-src',
    'eingebettetes Skript': 'script-src', eval: 'script-src', 'Funktion aus Text': 'script-src', 'Formular abschicken': 'form-action'
  };
  const attempts = await page.evaluate(async ({ names, FOREIGN }) => {
    const run = {
      'fetch zu fremder Adresse': async () => { const r = await fetch(`${FOREIGN}/fetch`); return `ANTWORT ${r.status}`; },
      'fetch zur eigenen Seite': async () => { const r = await fetch('/style.css'); return `ANTWORT ${r.status}`; },
      XMLHttpRequest: () => new Promise((resolve) => { const x = new XMLHttpRequest(); x.onerror = () => resolve('Fehler'); x.onload = () => resolve('ANTWORT'); try { x.open('GET', `${FOREIGN}/xhr`); x.send(); } catch (e) { resolve(`Ausnahme ${e.name}`); } }),
      sendBeacon: async () => (navigator.sendBeacon(`${FOREIGN}/beacon`, 'geheim') ? 'eingereiht' : 'abgelehnt'),
      WebSocket: () => new Promise((resolve) => { try { const w = new WebSocket(`${FOREIGN.replace(/^http/, 'ws')}/ws`); w.onerror = () => resolve('Fehler'); w.onopen = () => resolve('OFFEN'); } catch (e) { resolve(`Ausnahme ${e.name}`); } }),
      EventSource: () => new Promise((resolve) => { try { const e = new EventSource(`${FOREIGN}/sse`); e.onerror = () => resolve('Fehler'); e.onopen = () => resolve('OFFEN'); } catch (err) { resolve(`Ausnahme ${err.name}`); } }),
      'Bild von außen': () => new Promise((resolve) => { const i = new Image(); i.onload = () => resolve('GELADEN'); i.onerror = () => resolve('Fehler'); i.src = `${FOREIGN}/bild.png`; }),
      'Skript von außen': () => new Promise((resolve) => { const s = document.createElement('script'); s.onload = () => resolve('GELADEN'); s.onerror = () => resolve('Fehler'); s.src = `${FOREIGN}/skript.js`; document.body.append(s); }),
      'eingebettetes Skript': async () => { const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.body.append(s); return window.__inline === 1 ? 'AUSGEFÜHRT' : 'nicht ausgeführt'; },
      eval: async () => `AUSGEFÜHRT ${eval('1 + 1')}`,
      'Funktion aus Text': async () => `AUSGEFÜHRT ${new Function('return 3')()}`,
      'Formular abschicken': async () => { const f = document.createElement('form'); f.action = `${FOREIGN}/formular`; f.method = 'post'; document.body.append(f); f.requestSubmit(); return 'abgeschickt?'; }
    };
    const out = {};
    for (const name of names) {
      const before = window.__v.length;
      let result;
      try { result = await Promise.race([run[name](), new Promise((r) => setTimeout(() => r('keine Antwort'), 2500))]); } catch (e) { result = `Ausnahme ${e.name}`; }
      await new Promise((r) => setTimeout(r, 300));
      out[name] = { result, seen: window.__v.slice(before).map((v) => v.d) };
    }
    return out;
  }, { names: Object.keys(wanted), FOREIGN });
  for (const [name, directive] of Object.entries(wanted)) {
    const { result, seen } = attempts[name];
    const reported = seen.some((d) => d.startsWith(directive));
    const succeeded = /^(ANTWORT|OFFEN|GELADEN|AUSGEFÜHRT)/.test(result);
    check(reported && !succeeded, `Versuch "${name}": blockiert und als Verstoß gegen ${directive} gemeldet`, `Ergebnis: ${result}; gemeldet: ${seen.join(',') || 'nichts'}`);
  }
  await page.waitForTimeout(500);
  check(foreign.hits.length === 0, 'trotz aller Versuche kam beim fremden Server NICHTS an (0 Anfragen)', foreign.hits.join(', '));
  check(logs.filter((l) => l.startsWith('SEITENFEHLER')).length === 0, 'kein Programmfehler während der Benutzung');
  await ctx.close();

  // Startseite: darf nur dem Formular schreiben
  const home = await newPage(browser);
  const resp = await home.page.goto(`${BASE}/`, { waitUntil: 'load' });
  const homePolicy = resp.headers()['content-security-policy'] || (await home.page.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || ''));
  check(/connect-src 'self'/.test(homePolicy) && /form-action 'self'/.test(homePolicy), 'Startseite: darf nur dem eigenen Formular schreiben', homePolicy);
  const homeAttempt = await home.page.evaluate(async () => { try { await fetch(`${FOREIGN}/fetch`); return 'ANTWORT'; } catch (e) { return 'blockiert'; } });
  check(homeAttempt === 'blockiert', 'Startseite: fremde Adressen sind trotzdem blockiert');
  await home.ctx.close();
}


console.log('\n##### 1) Server wie hinter dem Tunnel (Regel als Header)');
await sicherheit(await startServer({ online: true }));
console.log('\n##### 2) Fertiger Bau wie bei GitHub Pages (Regel als Meta-Tag)');
await sicherheit(await startStaticBuild());
await finish();
