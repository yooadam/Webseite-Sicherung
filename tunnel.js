// Macht dein Kontaktformular aus dem Internet erreichbar (mit ngrok).
//
//   npm run online          nur das Formular (für deine Seite bei GitHub Pages)
//   npm run online:seite    die ganze Seite (zum Vorzeigen, ohne GitHub)
//
// Einmalig vorher:  npm run einrichten
//
// Was passiert:
//   1. Der Server startet im Online-Modus (Port 8080, nur für den Tunnel).
//   2. ngrok baut den Tunnel auf. Ausgehend über Port 443, an deiner VM wird nichts geöffnet.
//   3. Nach ONLINE_STUNDEN (Standard: 4) schaltet sich alles von selbst ab.
//      Mit Strg + C beendest du es jederzeit sofort.

'use strict';

const { spawn } = require('child_process');
const path = require('path');

try { process.loadEnvFile(path.join(__dirname, '.env')); } catch (e) { /* ohne .env ist das okay */ }

const PORT = 8080;
const WHOLE_SITE = process.argv.includes('--seite');
const HOURS = Math.min(Math.max(Number(process.env.ONLINE_STUNDEN) || 4, 0.1), 24);
const TOKEN = String(process.env.NGROK_AUTHTOKEN || '').trim();
const DOMAIN = String(process.env.NGROK_DOMAIN || '').trim();
const REPO = String(process.env.GITHUB_REPO || '').trim();

if (!TOKEN) {
  console.error('\n  Dir fehlt noch dein ngrok-Schlüssel. Das machst du nur einmal:');
  console.error('  Tippe:  npm run einrichten   und folge den Schritten.\n');
  process.exit(1);
}

let ngrok;
try { ngrok = require('@ngrok/ngrok'); } catch (e) {
  console.error('\n  Das ngrok-Paket fehlt. Tippe einmal:  npm install\n');
  process.exit(1);
}

// Welche Webseiten dürfen dem Formular schreiben? Deine Seite bei GitHub Pages.
const allowed = new Set(String(process.env.ERLAUBTE_SEITE || '').split(',').map((s) => s.trim()).filter(Boolean));
if (REPO.includes('/')) allowed.add(`https://${REPO.split('/')[0].toLowerCase()}.github.io`);

console.log('\n  Starte … das dauert ein paar Sekunden.\n');

const server = spawn(process.execPath, ['server.js'], {
  cwd: __dirname,
  env: {
    ...process.env,
    ONLINE: '1', PORT: String(PORT), HOST: '127.0.0.1',
    NUR_FORMULAR: WHOLE_SITE ? '0' : '1',
    ERLAUBTE_SEITE: [...allowed].join(',')
  },
  stdio: ['ignore', 'inherit', 'inherit']
});

let closing = false;
function stop(message, code = 0) {
  if (closing) return;
  closing = true;
  console.log(`\n  ${message}\n`);
  Promise.resolve()
    .then(() => ngrok.disconnect())
    .catch(() => {})
    .finally(() => { server.kill('SIGTERM'); setTimeout(() => process.exit(code), 500).unref(); });
}

async function waitFor(url, tries, init = {}) {
  for (let i = 0; i < tries; i++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(4000) });
      if (response.ok) return true;
    } catch (e) { /* noch nicht da, nochmal versuchen */ }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

function explain(error) {
  const text = String(error && error.message ? error.message : error);
  console.error('\n  Der Tunnel konnte nicht gestartet werden.');
  if (/ERR_NGROK_10[0-9]|authtoken|authentication/i.test(text)) console.error('  Dein ngrok-Schlüssel wird nicht akzeptiert. Mit  npm run einrichten -- neu  kannst du ihn neu eintragen.');
  else if (/ERR_NGROK_108|limit/i.test(text)) console.error('  Bei ngrok läuft schon ein Tunnel von dir (kostenlos sind höchstens 3 gleichzeitig). Beende die anderen und versuch es nochmal.');
  else if (/domain/i.test(text)) console.error('  Die Adresse (NGROK_DOMAIN) gehört nicht zu deinem ngrok-Konto. Prüfe sie unter https://dashboard.ngrok.com/domains');
  else if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|network/i.test(text)) console.error('  Die Verbindung zu ngrok klappt gerade nicht. Versuch es gleich nochmal.');
  console.error(`  Technische Meldung: ${text.split('\n')[0]}`);
}

(async () => {
  if (!(await waitFor(`http://127.0.0.1:${PORT}/`, 30))) return stop('Der Server ist nicht gestartet.', 1);

  let listener;
  try {
    listener = await ngrok.forward({ addr: PORT, authtoken: TOKEN, ...(DOMAIN ? { domain: DOMAIN } : {}) });
  } catch (error) {
    explain(error);
    return stop('Beendet.', 1);
  }

  const url = String(listener.url()).replace(/\/$/, '');
  const reachable = await waitFor(`${url}/`, 20, { headers: { 'User-Agent': 'tunnel-check' } });
  const until = new Date(Date.now() + HOURS * 3600 * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const line = (text = '') => console.log(`  │  ${text}`);

  console.log('  ┌──────────────────────────────────────────────────────────────');
  if (WHOLE_SITE) {
    line('Deine Seite ist ONLINE (Vorschau)');
    line();
    line(`Deutsch:   ${url}/`);
    line(`Englisch:  ${url}/en/`);
    line();
    line('- Wer den Link kennt, kann die Seite sehen. Sonst niemand.');
    line('- Beim ersten Besuch sehen Gäste eine kurze ngrok-Hinweisseite ("Visit Site").');
  } else {
    line('Dein KONTAKTFORMULAR ist ONLINE');
    line();
    line(`Adresse:  ${url}/api/contact`);
    line();
    line('- Nur das Formular ist erreichbar, sonst nichts von deinem Rechner.');
    line('- Nachrichten von deiner GitHub-Seite kommen jetzt bei dir an.');
    line('- Ist dieses Fenster zu, zeigt das Formular eine Fehlermeldung und');
    line('  verweist auf LinkedIn. Du verlierst nichts, es kann nur niemand schreiben.');
    if (!DOMAIN) {
      line();
      line(`ACHTUNG: Deine feste Adresse ist  ${new URL(url).host}`);
      line('Trage sie mit  npm run einrichten  ein (Schritt "ngrok-Adresse"),');
      line('damit die veröffentlichte Seite sie kennt.');
    }
    if (!allowed.size) {
      line();
      line('ACHTUNG: Es ist noch keine GitHub-Seite eingetragen (npm run einrichten).');
    }
  }
  line();
  line(`- Automatisches Ende um ${until} Uhr. Sofort beenden: Strg + C`);
  line('- Nachrichten ansehen (in einem 2. Terminal): npm run nachrichten');
  if (!reachable) line('- Hinweis: Die Adresse antwortet noch nicht. Warte kurz und teste nochmal.');
  console.log('  └──────────────────────────────────────────────────────────────\n');
})();

server.on('exit', () => stop('Der Server wurde beendet. Das Formular ist nicht mehr online.', 1));
process.on('SIGINT', () => stop('Beendet. Nichts ist mehr online.'));
process.on('SIGTERM', () => stop('Beendet. Nichts ist mehr online.'));
setTimeout(() => stop(`Die ${HOURS} Stunden sind um. Nichts ist mehr online.`), HOURS * 3600 * 1000).unref();
