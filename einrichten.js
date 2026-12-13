// Richtet alles ein, was du für den Gang ins Internet brauchst.
// Alle Schlüssel landen in der geheimen Datei .env (nie in Git, nie bei Besuchern).
//
//   npm run einrichten             fragt nur nach dem, was noch fehlt
//   npm run einrichten -- ngrok    nur der ngrok-Teil
//   npm run einrichten -- github   nur der GitHub-Teil
//   npm run einrichten -- neu      fragt alles noch einmal ab
//
// Leere Eingabe (nur Enter) überspringt einen Schritt. Du kannst später weitermachen.

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ENV_FILE = process.env.ENV_DATEI || path.join(__dirname, '.env');   // ENV_DATEI nur für Tests

const lastWord = (v) => v.split(/\s+/).filter(Boolean).pop() || '';

const ITEMS = [
  {
    group: 'ngrok', key: 'NGROK_AUTHTOKEN', secret: true, label: 'Dein ngrok-Schlüssel',
    intro: [
      'ngrok: damit dein Kontaktformular Nachrichten bei dir empfangen kann',
      '  1. Öffne  https://dashboard.ngrok.com/signup  und lege ein kostenloses Konto an',
      '     (geht auch mit Google oder GitHub).',
      '  2. Öffne  https://dashboard.ngrok.com/get-started/your-authtoken',
      '     und klicke bei deinem Authtoken auf "Copy".'
    ],
    prepare: lastWord,
    valid: (v) => /^[A-Za-z0-9_]{20,120}$/.test(v),
    error: 'Das sieht nicht wie ein ngrok-Schlüssel aus (Buchstaben, Zahlen, Unterstriche, ziemlich lang).'
  },
  {
    group: 'ngrok', key: 'NGROK_DOMAIN', secret: false, label: 'Deine feste ngrok-Adresse',
    intro: [
      '  3. Öffne  https://dashboard.ngrok.com/domains',
      '     Dort steht deine feste Adresse, sie sieht so aus:  name-123.ngrok-free.app',
      '     Kopiere sie (mit oder ohne https://).'
    ],
    prepare: (v) => v.replace(/^https?:\/\//i, '').split('/')[0].trim().toLowerCase(),
    valid: (v) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v),
    error: 'Das sieht nicht wie eine Internet-Adresse aus. Beispiel: name-123.ngrok-free.app'
  },
  {
    group: 'github', key: 'GITHUB_REPO', secret: false, label: 'Dein GitHub-Repository (benutzername/repo-name)',
    intro: [
      'GitHub: damit deine Seite dauerhaft im Internet steht',
      '  1. Öffne  https://github.com/new  und lege ein neues Repository an:',
      '       - Name: etwas Unauffälliges, das man nicht errät, z. B.  kb7x2-seite',
      '       - Sichtbarkeit: Public (GitHub Pages braucht das im kostenlosen Tarif)',
      '       - NICHT "Add a README file" ankreuzen. Es soll leer bleiben.',
      '       - Hash algorithm: SHA-1 (der Standard). NICHT SHA-256 wählen, das passt nicht zu dieser Seite.',
      '  2. Trage hier ein, wie es heißt, in der Form:  benutzername/repo-name'
    ],
    prepare: (v) => v.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '').trim(),
    valid: (v) => /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(v),
    error: 'Bitte in der Form  benutzername/repo-name  eingeben.'
  },
  {
    group: 'github', key: 'GITHUB_TOKEN', secret: true, label: 'Dein GitHub-Schlüssel',
    intro: [
      '  3. Erstelle einen Zugriffsschlüssel:  https://github.com/settings/personal-access-tokens/new',
      '       - Token name: Webseite      Expiration: 90 days',
      '       - Repository access: "Only select repositories" und dann DEIN neues Repository wählen',
      '       - Permissions, dann Repository permissions, dann  Contents: "Read and write"',
      '       - ganz unten auf "Generate token" klicken und den Schlüssel kopieren'
    ],
    prepare: lastWord,
    valid: (v) => /^(github_pat_[A-Za-z0-9_]{40,255}|ghp_[A-Za-z0-9]{30,255})$/.test(v),
    error: 'Das sieht nicht wie ein GitHub-Schlüssel aus. Er beginnt mit  github_pat_  und ist sehr lang.'
  }
];

/* .env lesen und schreiben ------------------------------------------------ */
function readEnv() {
  const values = {};
  if (!fs.existsSync(ENV_FILE)) return values;
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match) values[match[1]] = match[2];
  }
  return values;
}

function writeEnv(key, value) {
  const old = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
  const kept = old.split('\n').filter((line) => !new RegExp(`^\\s*${key}\\s*=`).test(line)).join('\n').replace(/\n+$/, '');
  fs.writeFileSync(ENV_FILE, `${kept}${kept ? '\n' : ''}${key}=${value}\n`, { mode: 0o600 });
  fs.chmodSync(ENV_FILE, 0o600);
}

/* Eingabe: unsichtbar für Schlüssel, normal für Namen ---------------------- */
const piped = process.stdin.isTTY ? null : fs.readFileSync(0, 'utf8').split('\n');   // z. B. bei Tests

function askVisible(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (answer) => { rl.close(); resolve(answer.trim()); });
  });
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          return resolve(value.trim());
        }
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(1); }     // Strg + C
        if (ch === '\u007f' || ch === '\b') { value = value.slice(0, -1); continue; }
        if (ch >= ' ') value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

function ask(item) {
  const prompt = `\n  ${item.label}: `;
  if (piped) { process.stdout.write(prompt + '\n'); return Promise.resolve((piped.shift() || '').trim()); }
  return item.secret ? askHidden(prompt + (item.secret ? '(unsichtbar) ' : '')) : askVisible(prompt);
}

/* Ablauf ------------------------------------------------------------------ */
(async () => {
  const args = process.argv.slice(2);
  const only = ['ngrok', 'github'].find((g) => args.includes(g));
  const again = args.includes('neu');
  const current = readEnv();

  const todo = ITEMS.filter((item) => (!only || item.group === only) && (again || !current[item.key]));
  if (!todo.length) {
    console.log('\n  Alles ist schon eingerichtet. Mit  npm run einrichten -- neu  kannst du alles noch einmal eintragen.\n');
    return;
  }

  const saved = [];
  const skipped = [];
  let lastGroup = '';
  for (const item of todo) {
    console.log('');
    if (item.group !== lastGroup && item.intro[0] && !item.intro[0].startsWith('  ')) console.log(`  ── ${item.intro[0]}`);
    item.intro.filter((line, index) => index > 0 || line.startsWith('  ')).forEach((line) => console.log(`  ${line}`));
    lastGroup = item.group;

    for (;;) {
      const raw = await ask(item);
      if (!raw) { skipped.push(item.label); break; }
      const value = item.prepare(raw);
      if (item.valid(value)) { writeEnv(item.key, value); saved.push(item.label); break; }
      console.log(`\n  ${item.error}`);
      if (piped) { skipped.push(item.label); break; }     // bei Tests nicht endlos fragen
    }
  }

  console.log('');
  if (saved.length) console.log(`  Gespeichert in der geheimen Datei .env:\n${saved.map((s) => `   - ${s}`).join('\n')}`);
  if (skipped.length) console.log(`\n  Noch offen (mit  npm run einrichten  machst du weiter):\n${skipped.map((s) => `   - ${s}`).join('\n')}`);
  const after = readEnv();
  if (after.NGROK_AUTHTOKEN && after.NGROK_DOMAIN && after.GITHUB_REPO && after.GITHUB_TOKEN) {
    console.log('\n  Alles da! Als Nächstes:');
    console.log('   1. npm run veroeffentlichen   lädt deine Seite zu GitHub Pages hoch');
    console.log('   2. npm run online             nimmt Nachrichten aus dem Formular entgegen');
  }
  console.log('');
})();
