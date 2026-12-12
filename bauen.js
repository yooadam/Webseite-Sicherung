// Baut die fertige Webseite in den Ordner docs/ (genau so, wie GitHub Pages sie ausliefert).
//
//   npm run bauen
//
// Dabei passiert:
//  - Es werden nur die Dateien der Webseite kopiert: kein Server, keine Schlüssel, keine Nachrichten.
//  - Die Platzhalter __ORIGIN__ und __FORMULAR__ werden durch deine echten Adressen ersetzt.
//  - Die Sicherheitsregeln (Content-Security-Policy) kommen als Meta-Tag in jede Seite,
//    weil GitHub Pages keine eigenen Header erlaubt.
//
// Den Ordner docs/ kannst du jederzeit löschen. Er wird bei jedem Bauen neu erzeugt.

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PAGES = ['index.html', 'en/index.html', 'impressum.html', 'datenschutz.html'];
const FILES = ['style.css', 'script.js', 'boot.js'];
const FOLDERS = { bilder: /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(svg|png|jpe?g|webp|avif|ico)$/, schriften: /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(woff2|txt)$/ };

// Liest alle Einstellungen (aus .env bzw. Umgebung) und leitet die Adressen daraus ab
function settings(env = process.env) {
  const repo = String(env.GITHUB_REPO || '').trim();                  // benutzername/repo
  const [owner, name] = repo.split('/');
  const origin = String(env.SEITEN_ADRESSE || (owner && name ? `https://${owner.toLowerCase()}.github.io/${name}` : '')).trim().replace(/\/+$/, '');
  const domain = String(env.NGROK_DOMAIN || '').trim();
  const form = String(env.FORMULAR_ADRESSE || (domain ? `https://${domain}/api/contact` : '')).trim();
  const out = path.resolve(ROOT, env.BAU_ORDNER || 'docs');
  return { repo, origin, form, out };
}

// Sicherheitsregeln für die Seite. "connect-src" erlaubt genau eine fremde Adresse: dein Formular.
function policy(form) {
  const formOrigin = /^https?:\/\//.test(form) ? new URL(form).origin : '';
  return [
    "default-src 'none'", "img-src 'self'", "style-src 'self'", "script-src 'self'", "font-src 'self'",
    `connect-src 'self'${formOrigin ? ` ${formOrigin}` : ''}`,
    "form-action 'self'", "base-uri 'none'", "object-src 'none'"
  ].join('; ');
}

function transform(html, { origin, form }) {
  return html
    .replace(/[ \t]*<!--[\s\S]*?-->[ \t]*\n?/g, '')        // meine Hinweise an dich gehören nicht in die fertige Seite
    .replaceAll('__ORIGIN__', origin)
    .replaceAll('__FORMULAR__', form)
    .replace('<meta charset="utf-8">',
      `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${policy(form)}">\n  <meta name="referrer" content="no-referrer">`);
}

function build(env = process.env) {
  const s = settings(env);

  // Sicherheitsnetz: Wir löschen nur Ordner, die eindeutig "docs…" heißen und nicht das Projekt selbst sind.
  if (!/^docs[\w-]*$/.test(path.basename(s.out)) || s.out === ROOT || ROOT.startsWith(s.out + path.sep)) {
    throw new Error(`Der Ordner ${s.out} ist nicht erlaubt (er muss "docs" heißen).`);
  }
  fs.rmSync(s.out, { recursive: true, force: true });
  fs.mkdirSync(s.out, { recursive: true });

  let count = 0;
  for (const page of PAGES) {
    const target = path.join(s.out, page);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, transform(fs.readFileSync(path.join(ROOT, page), 'utf8'), s));
    count++;
  }
  for (const file of FILES) { fs.copyFileSync(path.join(ROOT, file), path.join(s.out, file)); count++; }
  for (const [folder, pattern] of Object.entries(FOLDERS)) {
    fs.mkdirSync(path.join(s.out, folder), { recursive: true });
    for (const file of fs.readdirSync(path.join(ROOT, folder))) {
      if (!pattern.test(file)) continue;
      fs.copyFileSync(path.join(ROOT, folder, file), path.join(s.out, folder, file));
      count++;
    }
  }
  fs.writeFileSync(path.join(s.out, '.nojekyll'), '');   // GitHub soll die Dateien unverändert ausliefern

  const warnings = [];
  if (!s.origin) warnings.push('Die Adresse der Seite fehlt (GITHUB_REPO). Die Vorschau-Karte für LinkedIn funktioniert so nicht.');
  if (!s.form) warnings.push('Die Formular-Adresse fehlt (NGROK_DOMAIN). Das Formular kann so nichts senden.');
  return { ...s, count, warnings };
}

module.exports = { build, settings };

if (require.main === module) {
  try { process.loadEnvFile(path.join(ROOT, '.env')); } catch (e) { /* ohne .env ist das okay */ }
  try {
    const result = build();
    console.log(`\n  Fertig: ${result.count} Dateien in ${path.relative(ROOT, result.out) || result.out}/`);
    console.log(`  Adresse der Seite:   ${result.origin || '(noch nicht eingerichtet)'}`);
    console.log(`  Adresse des Formulars: ${result.form || '(noch nicht eingerichtet)'}`);
    result.warnings.forEach((w) => console.log(`\n  Achtung: ${w}`));
    console.log('');
  } catch (error) {
    console.error(`\n  Das Bauen hat nicht geklappt: ${error.message}\n`);
    process.exit(1);
  }
}
