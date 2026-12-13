// Tests für den Seiten-Generator: Sicherheit beim Zusammensetzen, Einstellungen, Sprachen, Visitenkarte.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { html, raw, jsonBlock } = require('../vorlagen/html.js');
const seiten = require('../seiten.js');


test('html maskiert alles Fremde, aber nicht die eigenen Bausteine', () => {
  const evil = '<script>alert(1)</script> "><img src=x onerror=alert(1)> & \'';
  const out = html`<p title="${evil}">${evil}</p>${raw('<b>fett</b>')}${html`<i>${evil}</i>`}`.text;
  assert.ok(!out.includes('<script>'), 'kein Skript-Tag');
  assert.ok(!/<img/.test(out), 'kein Bild-Tag');
  assert.ok(out.includes('&lt;script&gt;'));
  assert.ok(out.includes('<b>fett</b>'), 'raw bleibt unverändert');
  assert.equal((out.match(/<i>/g) || []).length, 1, 'verschachteltes html wird nicht doppelt maskiert');
  assert.ok(out.includes('title="&lt;script&gt;'), 'auch in Attributen');
  assert.ok(!/title="[^"]*"[^>]*onerror/.test(out), 'Attribut lässt sich nicht verlassen');
});

test('html: Listen, leere Werte und Zahlen', () => {
  assert.equal(html`${[1, 2, 3]}|${null}|${undefined}|${false}|${true}|${0}`.text, '123|||||0');
});

test('jsonBlock kann nicht aus dem Block ausbrechen und bleibt lesbar', () => {
  const data = { a: '</script><script>alert(1)</script>', b: '\u2028\u2029', c: '<!-- x -->', d: 'a&b' };
  const out = jsonBlock('x', data).text;
  assert.equal((out.match(/<\/script>/g) || []).length, 1, 'nur das eigene Ende');
  assert.equal((out.match(/<script/g) || []).length, 1, 'nur der eigene Anfang');
  const inner = out.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');
  assert.ok(!/<|>|&/.test(inner));
  assert.deepEqual(JSON.parse(inner), data, 'nach dem Lesen identisch');
});


/* Einstellungen */
test('LinkedIn: nur echte https-Adressen von linkedin.com', () => {
  const take = (value) => seiten.loadSettings({ linkedin: value });
  assert.equal(take('https://www.linkedin.com/in/adam-test/').cfg.linkedin, 'https://www.linkedin.com/in/adam-test/');
  assert.equal(take('https://linkedin.com/in/x').problems.length, 0);
  for (const bad of ['javascript:alert(1)', 'http://www.linkedin.com/in/x', 'https://www.linkedin.com.evil.com/in/x', 'https://evil.com/www.linkedin.com',
    'https://user:pw@www.linkedin.com/in/x', 'data:text/html,<script>', 'linkedin.com/in/x', 'https://notlinkedin.com/', 'https://evil.com\\@www.linkedin.com']) {
    const result = take(bad);
    assert.equal(result.cfg.linkedin, '', `abgelehnt: ${bad}`);
    assert.ok(result.problems.length > 0, `gemeldet: ${bad}`);
  }
});

test('Einstellungen: Tippfehler und falsche Typen werden gemeldet und durch Standardwerte ersetzt', () => {
  const r = seiten.loadSettings({ linkdin: 'x', sprachen: { de: 'ja', xx: true }, jahr: '2026', foto: '../geheim.jpg', standort: 'a'.repeat(200), ki_hinweis: 'ja', rechtliches: { email: 'kein-mail' } });
  assert.ok(r.problems.some((p) => p.includes('linkdin')));
  assert.ok(r.problems.some((p) => p.includes('sprachen.xx')));
  assert.equal(r.cfg.sprachen.de, true, 'Standard statt "ja"');
  assert.equal(r.cfg.jahr, 2026);
  assert.equal(r.cfg.foto, '', 'Pfade außerhalb von bilder/ werden abgelehnt');
  assert.equal(r.cfg.standort, '');
  assert.equal(r.cfg.ki_hinweis, false, 'nur echtes true zählt');
  assert.equal(r.cfg.rechtliches.email, '');
});

test('Notizen mit Unterstrich in einstellungen.json sind erlaubt', () => {
  assert.equal(seiten.loadSettings({ _notiz: 'x', sprachen: { _hinweis: 'x' } }).problems.length, 0);
});


/* Visitenkarte */
test('vCard: Pflichtzeilen, Zeilenenden und Zeilenlänge stimmen', () => {
  const longUrl = `https://example.github.io/${'sehr-langer-pfad-'.repeat(8)}`;
  const card = seiten.vcard({ name: 'Adam J. O.', linkedin: 'https://www.linkedin.com/in/adam-test/' }, longUrl);
  assert.ok(card.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n'));
  assert.ok(card.endsWith('END:VCARD\r\n'));
  assert.ok(card.includes('N:J. O.;Adam;;;\r\n'));
  assert.ok(card.includes('FN:Adam J. O.\r\n'));
  assert.ok(!/[^\r]\n/.test(card), 'nur CRLF');
  for (const line of card.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `Zeile zu lang: ${line.length}`);
  const unfolded = card.replace(/\r\n /g, '');
  assert.ok(unfolded.includes(`item1.URL:${longUrl}/`), 'umgebrochene URL ist unfolded wieder vollständig');
  assert.ok(unfolded.includes('item2.URL:https://www.linkedin.com/in/adam-test/'));
});

test('vCard: ohne Adressen gibt es keine Datei, Sonderzeichen werden maskiert', () => {
  assert.equal(seiten.vcard({ name: 'Adam J. O.', linkedin: '' }, ''), '');
  const card = seiten.vcard({ name: 'Ann; Be,\\ Cy\nZed', linkedin: '' }, 'https://x.example');
  assert.ok(card.includes('FN:Ann\\; Be\\,\\\\ Cy\\nZed'));
  assert.equal(card.split('\r\n').filter((l) => l.startsWith('FN')).length, 1, 'keine eingeschleuste Zeile');
});


/* Vorlagen-Prüfung */
test('lintPack findet Tippfehler in den Nachrichten-Vorlagen', () => {
  const good = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'texte', 'vorlagen.json'), 'utf8')).de;
  const none = [];
  seiten.lintPack(good, 'de', none);
  assert.deepEqual(none, [], 'die echten Vorlagen sind in Ordnung');

  const bad = JSON.parse(JSON.stringify(good));
  bad.templates.thanks.formal = 'Hallo {vorname}, [[offen {place} <b>fett</b>';
  delete bad.templates.nudge.casual;
  bad.greeting.formal_f = '';
  const problems = [];
  seiten.lintPack(bad, 'de', problems);
  const text = problems.join('\n');
  assert.match(text, /vorname/);
  assert.match(text, /doppelten eckigen Klammern/);
  assert.match(text, /HTML/);
  assert.match(text, /templates\.nudge\.casual/);
  assert.match(text, /greeting\.formal_f/);
});


/* Sprachen: nur Geprüftes wird veröffentlicht */
test('veröffentlicht werden nur geprüfte Sprachen, Entwürfe gibt es nur beim Arbeiten', () => {
  const dev = seiten.renderAll({ mode: 'dev' });
  const pub = seiten.renderAll({ mode: 'public', origin: 'https://example.github.io/seite' });
  const block = (text) => JSON.parse(text.match(/<script type="application\/json" id="nb-vorlagen">([\s\S]*?)<\/script>/)[1]);

  assert.deepEqual(Object.keys(block(dev.files.get('notizbuch.html'))), ['de', 'en', 'es', 'ar']);
  assert.equal(block(dev.files.get('notizbuch.html')).ar.draft, true);
  assert.deepEqual(Object.keys(block(pub.files.get('notizbuch.html'))), ['de', 'en'], 'ohne Spanisch und Arabisch');
  assert.ok(!pub.files.get('notizbuch.html').includes('السيد'), 'kein arabischer Entwurfstext');
  assert.ok(!pub.files.get('notizbuch.html').includes('Estimad'), 'kein spanischer Entwurfstext');
  const lead = (files) => files.get('notizbuch.html').match(/page-head__lead">([^<]*)</)[1];
  assert.match(lead(pub.files), /auf Deutsch und Englisch\./, 'nennt nur, was es wirklich gibt');
  assert.match(lead(dev.files), /Deutsch, Englisch, Spanisch und Arabisch/);
  for (const key of pub.files.keys()) assert.ok(!/^(es|ar)\//.test(key), `nicht veröffentlicht: ${key}`);
});

test('Erzeugte Seiten haben keinen eingebetteten Code und laden nichts von außen', () => {
  const { files } = seiten.renderAll({ mode: 'dev', settings: { linkedin: 'https://www.linkedin.com/in/adam-test/' } });
  assert.ok(files.size >= 5);
  for (const [name, content] of files) {
    if (!name.endsWith('.html')) continue;
    assert.ok(!/<script(?![^>]*\bsrc=)(?![^>]*type="application\/json")/i.test(content), `${name}: eingebettetes Skript`);
    assert.ok(!/<[^>]+\son[a-z]+\s*=/i.test(content), `${name}: Ereignis-Attribut (onclick usw.)`);
    assert.ok(!/<[^>]+\sstyle\s*=/i.test(content), `${name}: style-Attribut`);
    assert.ok(!/<style[\s>]/i.test(content), `${name}: style-Block`);
    assert.ok(!/javascript:/i.test(content.replace(/<!--[\s\S]*?-->/g, '')), `${name}: javascript:-Adresse`);
    assert.ok(!/<(script|img|link|iframe|source|audio|video)[^>]+(src|href)="https?:/i.test(content), `${name}: lädt etwas von außen`);
    for (const match of content.matchAll(/<a [^>]*href="(https?:[^"]+)"/g)) {
      assert.match(match[1], /^https:\/\/www\.linkedin\.com\//, `${name}: unerwarteter Link ${match[1]}`);
    }
    for (const match of content.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) assert.match(match[0], /rel="noopener noreferrer"/, `${name}: ${match[0]}`);
  }
});

test('ohne LinkedIn-Adresse gibt es keinen LinkedIn-Knopf und keine Erwähnung in den Meldungen', () => {
  const { files } = seiten.renderAll({ mode: 'dev', settings: { linkedin: '' } });
  for (const [name, content] of files) {
    if (name.endsWith('.html')) assert.ok(!/linkedin/i.test(content.replace(/<!--[\s\S]*?-->/g, '')), `${name} erwähnt LinkedIn`);
  }
});

test('finalize setzt die Adressen ein', () => {
  const out = seiten.finalize('<a href="__ORIGIN__/x">__FORMULAR__</a>', { origin: 'https://a.example', form: 'https://f.example/api' });
  assert.equal(out, '<a href="https://a.example/x">https://f.example/api</a>');
});

test('Pfade: nichts wird außerhalb des Projekts geschrieben', () => {
  assert.throws(() => seiten.writeAll(new Map([['../boese.html', 'x']])), /Unzulässiger Pfad/);
  assert.throws(() => seiten.writeAll(new Map([['/etc/boese.html', 'x']])), /Unzulässiger Pfad/);
});
