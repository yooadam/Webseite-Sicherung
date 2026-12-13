// Lädt deine fertige Webseite zu GitHub Pages hoch.
//
//   npm run veroeffentlichen
//
// Einmalig vorher:  npm run einrichten   (GitHub-Repository, GitHub-Schlüssel und ngrok-Adresse)
//
// Was passiert:
//  1. Die Seite wird frisch gebaut (siehe bauen.js) in den Ordner docs/.
//  2. Der Inhalt von docs/ wird in dein GitHub-Repository hochgeladen.
//     Dort liegt nur die fertige Webseite, nie dein Server, deine Schlüssel oder deine Nachrichten.
//  3. GitHub Pages zeigt die neue Version nach ein bis zwei Minuten an.
//
// Wichtig: Das Repository ist nur für die Seite gedacht. Bei jedem Hochladen wird sein Inhalt ersetzt.
// Liegt dort Quellcode (server.js oder package.json), z. B. deine Sicherung, bricht das Programm ab
// und lässt alles unberührt.

'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { build } = require('./bauen.js');

try { process.loadEnvFile(path.join(__dirname, '.env')); } catch (e) { /* ohne .env ist das okay */ }

const repo = String(process.env.GITHUB_REPO || '').trim();
const token = String(process.env.GITHUB_TOKEN || '').trim();

const missing = [];
if (!repo) missing.push('dein GitHub-Repository');
if (!token) missing.push('dein GitHub-Schlüssel');
if (!String(process.env.NGROK_DOMAIN || process.env.FORMULAR_ADRESSE || '').trim()) missing.push('deine feste ngrok-Adresse (für das Formular)');
if (missing.length) {
  console.error(`\n  Es fehlt noch: ${missing.join(', ')}.`);
  console.error('  Tippe:  npm run einrichten   und folge den Schritten.\n');
  process.exit(1);
}

function fail(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

let result;
try { result = build(); } catch (error) { fail(`Das Bauen hat nicht geklappt: ${error.message}`); }
console.log(`\n  Seite gebaut (${result.count} Dateien). Lade hoch …`);

// Git arbeitet nur im Ordner docs/. Der Schlüssel wird nur für diesen einen Aufruf übergeben und nirgends gespeichert.
const git = (args) => execFileSync('git', args, {
  cwd: result.out,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GH_TOKEN: token }
});

const withKey = (args) => [
  '-c', 'credential.helper=',
  '-c', 'credential.helper=!f() { echo username=x-access-token; echo password=$GH_TOKEN; }; f',
  ...args
];

try {
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.name', 'Adam J. O.']);
  git(['config', 'user.email', 'webseite@users.noreply.github.com']);
  git(['add', '-A']);
  git(['commit', '-q', '-m', `Seite aktualisiert (${new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })})`]);
  git(['remote', 'add', 'origin', process.env.GITHUB_REMOTE_URL || `https://github.com/${repo}.git`]);

  // Schutz: Liegt im Ziel Quellcode (z. B. deine Sicherung), wird nichts überschrieben.
  if (git(withKey(['ls-remote', 'origin', 'refs/heads/main'])).trim()) {
    git(withKey(['fetch', '-q', '--depth', '1', 'origin', 'main']));
    const topLevel = git(['ls-tree', '--name-only', 'FETCH_HEAD']).split('\n');
    if (topLevel.includes('server.js') || topLevel.includes('package.json')) {
      fail(`In "${repo}" liegt dein Quellcode (zum Beispiel server.js). Den überschreibe ich nicht, sonst wäre er weg.\n  Für die Live-Seite brauchst du ein eigenes, leeres Repository. Lege es bei GitHub an\n  und trage es ein mit:  npm run einrichten -- github neu`);
    }
  }

  git(withKey(['push', '--force', '-q', 'origin', 'main']));
} catch (error) {
  const text = String(error.stderr || error.message);
  if (/mismatched algorithms|hash algorithm/i.test(text)) fail(`Das GitHub-Repository "${repo}" hat ein anderes Format (SHA-256) als deine Seite.\n  Lege ein neues, leeres Repository an und lass dort bei "Hash algorithm" den Standard SHA-1 stehen.\n  Trage es danach ein mit:  npm run einrichten -- github neu`);
  if (/not found|repository .* not found/i.test(text)) fail(`GitHub findet das Repository "${repo}" nicht, oder dein Schlüssel hat dafür keine Rechte.\n  Prüfe den Namen (benutzername/repo) und ob der Schlüssel dieses Repository mit "Contents: Read and write" einschließt.`);
  if (/denied|403|permission|authentication|invalid username|401/i.test(text)) fail('GitHub lehnt deinen Schlüssel ab. Er ist vielleicht abgelaufen oder hat zu wenig Rechte.\n  Erstelle einen neuen und trage ihn mit  npm run einrichten  ein.');
  if (/resolve host|could not resolve|timed out|network/i.test(text)) fail('Die Verbindung zu GitHub klappt gerade nicht. Versuch es gleich nochmal.');
  fail(`Das Hochladen hat nicht geklappt:\n  ${text.trim().split('\n').slice(-3).join('\n  ')}`);
}

console.log('\n  Hochgeladen.');
console.log(`\n  Adresse deiner Seite:   ${result.origin}/`);
console.log(`  Englische Version:      ${result.origin}/en/`);
console.log('\n  Beim allerersten Mal musst du GitHub Pages einschalten (einmalig, 1 Minute):');
console.log(`   1. Öffne  https://github.com/${repo}/settings/pages`);
console.log('   2. Bei "Source" wähle: Deploy from a branch');
console.log('   3. Bei "Branch" wähle: main  und den Ordner  / (root), dann auf Save klicken.');
console.log('   4. Nach ein bis zwei Minuten ist die Seite erreichbar.');
console.log('\n  Damit das Formular funktioniert, muss in einem Terminal  npm run online  laufen.\n');
