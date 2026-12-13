// Tests für den Bau, der zu GitHub Pages hochgeladen wird (npm run bauen).

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { build } = require('../bauen.js');
const pub = require('../oeffentlich.js');

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-test-'));
test.after(() => fs.rmSync(out, { recursive: true, force: true }));

const env = { BAU_ORDNER: out, GITHUB_REPO: 'Test/geheim-x', NGROK_DOMAIN: 'name-1.ngrok-free.app' };

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });
}

const result = build(env);
const files = listFiles(out);
const read = (rel) => fs.readFileSync(path.join(out, rel), 'utf8');

test('im Bau liegt nur, was Besucher sehen dürfen', () => {
  assert.ok(files.length > 10);
  for (const rel of files) assert.ok(rel === '.nojekyll' || pub.isPublic(rel), `nicht erlaubt im Bau: ${rel}`);
  for (const rel of ['index.html', 'en/index.html', 'notizbuch.html', 'en/notizbuch.html', 'impressum.html', 'datenschutz.html',
    'style.css', 'script.js', 'boot.js', 'notizbuch.js', 'bilder/favicon.svg', 'schriften/hanken-grotesk.woff2', '.nojekyll']) {
    assert.ok(files.includes(rel), `fehlt im Bau: ${rel}`);
  }
});

test('nichts Geheimes, keine Quelltexte, keine Sprachdateien', () => {
  const forbidden = /(^|\/)(\.env|\.git|node_modules|daten|werkzeuge|texte|vorlagen|tests|docs)(\/|$)|\.(md|json|test\.js|jsonl|log)$|^(server|seiten|oeffentlich|bauen|tunnel|einrichten|veroeffentlichen|nachrichten)\.js$|^package|^AGENTS/;
  for (const rel of files) assert.ok(!forbidden.test(rel), `gehört nicht in den Bau: ${rel}`);
  const everything = files.filter((rel) => /\.(html|js|css|vcf|svg)$/.test(rel)).map(read).join('\n');
  assert.ok(!/github_pat_|ghp_[A-Za-z0-9]{20}|NGROK_AUTHTOKEN|GITHUB_TOKEN/.test(everything), 'kein Schlüsselname oder Schlüssel');
});

test('nur geprüfte Sprachen: kein Spanisch, kein Arabisch', () => {
  for (const rel of files) assert.ok(!/^(es|ar)\//.test(rel), rel);
  assert.ok(!read('notizbuch.html').includes('السيد') && !read('en/notizbuch.html').includes('Estimad'));
  assert.ok(!read('index.html').includes('hreflang="es"') && !read('index.html').includes('hreflang="ar"'));
});

test('jede Seite trägt ihre eigene Sicherheitsregel im Kopf', () => {
  for (const rel of files.filter((f) => f.endsWith('.html'))) {
    const html = read(rel);
    const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(csp, `${rel}: keine Sicherheitsregel`);
    assert.ok(html.indexOf(csp[0]) < html.indexOf('<title>'), `${rel}: Regel muss vor allem anderen stehen`);
    assert.match(csp[1], /default-src 'none'/);
    assert.match(csp[1], /script-src 'self'/);
    assert.ok(!/unsafe-|\*/.test(csp[1]), `${rel}: Hintertür in der Regel`);
    if (/(^|\/)index\.html$/.test(rel)) {
      assert.match(csp[1], /connect-src 'self' https:\/\/name-1\.ngrok-free\.app(;|$)/, `${rel}: darf nur dem Formular schreiben`);
    } else {
      assert.match(csp[1], /connect-src 'none'/, `${rel}: darf nichts senden`);
      assert.match(csp[1], /form-action 'none'/, `${rel}: darf kein Formular abschicken`);
    }
    assert.match(html, /<meta name="referrer" content="no-referrer">/);
  }
});

test('Platzhalter sind ersetzt, Kommentare entfernt, Adressen stimmen', () => {
  for (const rel of files.filter((f) => /\.(html|vcf)$/.test(f))) {
    const text = read(rel);
    assert.ok(!/__ORIGIN__|__FORMULAR__|qr-slot/.test(text), `${rel}: Platzhalter übrig`);
    assert.ok(!text.includes('<!--'), `${rel}: Kommentar übrig`);
  }
  const index = read('index.html');
  assert.match(index, /<meta name="formular-adresse" content="https:\/\/name-1\.ngrok-free\.app\/api\/contact">/);
  assert.match(index, /<meta property="og:url" content="https:\/\/test\.github\.io\/geheim-x\/">/);
  assert.match(read('en/index.html'), /<meta property="og:url" content="https:\/\/test\.github\.io\/geheim-x\/en\/">/);
  assert.match(index, /<meta property="og:image" content="https:\/\/test\.github\.io\/geheim-x\/bilder\/og-bild\.png">/);
  assert.ok(read('kontakt.vcf').includes('https://test.github.io/geheim-x/'));
});

test('das Notizbuch im Bau hat die Vorlagen nur für geprüfte Sprachen', () => {
  const block = read('notizbuch.html').match(/<script type="application\/json" id="nb-vorlagen">([\s\S]*?)<\/script>/);
  assert.deepEqual(Object.keys(JSON.parse(block[1])), ['de', 'en']);
  assert.match(read('notizbuch.html'), /auf Deutsch und Englisch\./);
});

test('Warnungen sagen ehrlich, was noch fehlt', () => {
  const text = result.warnings.join('\n');
  assert.match(text, /LinkedIn/);
  assert.match(text, /Impressum und Datenschutz sind noch Vorlagen/);
  assert.match(text, /es, ar/);
});

test('der Bau löscht nur Ordner namens "docs…" und nie das Projekt', () => {
  assert.throws(() => build({ ...env, BAU_ORDNER: path.join(__dirname, '..') }), /nicht erlaubt/);
  assert.throws(() => build({ ...env, BAU_ORDNER: os.tmpdir() }), /nicht erlaubt/);
  assert.throws(() => build({ ...env, BAU_ORDNER: path.join(__dirname, '..', 'bilder') }), /nicht erlaubt/);
  assert.throws(() => build({ ...env, BAU_ORDNER: path.dirname(__dirname) }), /nicht erlaubt/);
});
