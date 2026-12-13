// Tests für die Liste "Was darf Besuchern ausgeliefert werden?" und die Sicherheitsregeln pro Seite.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pub = require('../oeffentlich.js');

test('erlaubt sind nur die vorgesehenen Dateien', () => {
  for (const rel of ['index.html', 'en/index.html', 'es/index.html', 'ar/index.html', 'notizbuch.html', 'en/notizbuch.html', 'impressum.html',
    'style.css', 'script.js', 'boot.js', 'notizbuch.js', 'kontakt.vcf', 'bilder/favicon.svg', 'bilder/og-bild.png', 'schriften/hanken-grotesk.woff2',
    'schriften/LIZENZ.txt', 'audio/vorstellung-de.m4a', 'audio/vorstellung-en.mp3', '/index.html']) {
    assert.equal(pub.isPublic(rel), true, `sollte erlaubt sein: ${rel}`);
  }
});

test('alles andere ist gesperrt, auch bei Tricks mit Pfaden', () => {
  for (const rel of ['.env', '.env.sample', '.git/config', 'server.js', 'seiten.js', 'oeffentlich.js', 'bauen.js', 'tunnel.js', 'einrichten.js',
    'veroeffentlichen.js', 'nachrichten.js', 'package.json', 'package-lock.json', 'README.md', 'AGENTS.md', 'einstellungen.json', 'texte/de.json',
    'texte/vorlagen.json', 'vorlagen/start.js', 'tests/notizbuch.test.js', 'daten/nachrichten.jsonl', 'node_modules/x/index.js', 'docs/index.html',
    'werkzeuge/ngrok', '../server.js', 'bilder/../.env', 'bilder/../../server.js', 'bilder/.env', 'bilder/x.js', 'bilder/x.html', 'bilder/x.svg.js',
    'schriften/x.js', 'schriften/../.env', 'audio/x.wav', 'audio/x.html', 'audio/../.env', 'audio/.hidden.mp3', 'audio/A.mp3', 'audio/x/y.mp3',
    'xx/index.html', 'en/x/index.html', 'en/index.php', 'en/.html', 'index.html/', '', 'SERVER.JS', 'style.css.map', 'script.js.bak', '%2e%2e/server.js', 'audio/x.m4a.exe']) {
    assert.equal(pub.isPublic(rel), false, `sollte gesperrt sein: ${rel}`);
  }
});

test('Sprache eines Pfads', () => {
  assert.equal(pub.languageOf('index.html'), 'de');
  assert.equal(pub.languageOf('en/notizbuch.html'), 'en');
  assert.equal(pub.languageOf('ar/index.html'), 'ar');
  assert.equal(pub.languageOf('/es/index.html'), 'es');
  assert.equal(pub.languageOf('bilder/a.svg'), 'de');
});

test('Sicherheitsregel: die Werkzeug-Seiten dürfen nichts senden, nur die Startseite darf dem Formular schreiben', () => {
  const strict = pub.policy('notizbuch.html');
  assert.match(strict, /connect-src 'none'/);
  assert.match(strict, /form-action 'none'/);
  assert.match(strict, /default-src 'none'/);
  assert.match(strict, /script-src 'self'/);
  assert.ok(!/unsafe-inline|unsafe-eval|\*|https?:|data:/.test(strict), 'keine Hintertüren in der Regel');

  const form = pub.policy('en/index.html', { formOrigin: 'https://mein-name.ngrok-free.app' });
  assert.match(form, /connect-src 'self' https:\/\/mein-name\.ngrok-free\.app/);
  assert.match(form, /form-action 'self'/);

  assert.match(pub.policy('impressum.html'), /connect-src 'none'/);
  assert.match(pub.policy('datenschutz.html'), /connect-src 'none'/);
  assert.match(pub.policy('gibt-es-nicht.html'), /connect-src 'none'/, 'im Zweifel streng');
  assert.equal(pub.pageKind('index.html'), 'form');
  assert.equal(pub.pageKind('en/notizbuch.html'), 'strict');
});

test('jede Seite, die ein eigenes Skript hat, steht in der Freigabeliste', () => {
  for (const script of pub.pageScripts()) assert.equal(pub.isPublic(script), true, script);
});
