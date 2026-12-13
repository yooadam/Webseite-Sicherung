// Baut die fertige Webseite in den Ordner docs/ (genau so, wie GitHub Pages sie ausliefert).
//
//   npm run bauen
//
// Dabei passiert:
//  - Die Seiten werden aus vorlagen/ und texte/ frisch zusammengesetzt. Es kommen nur geprüfte Sprachen hinein.
//  - Es werden nur die Dateien der Webseite kopiert: kein Server, keine Schlüssel, keine Nachrichten, keine Textdateien.
//    Was ausgeliefert werden darf, steht in oeffentlich.js (dieselbe Liste wie beim Server).
//  - Die Platzhalter __ORIGIN__ und __FORMULAR__ werden durch deine echten Adressen ersetzt.
//  - Die Sicherheitsregeln (Content-Security-Policy) kommen als Meta-Tag in jede Seite,
//    weil GitHub Pages keine eigenen Header erlaubt. Jede Seite bekommt ihre eigene Regel.
//
// Den Ordner docs/ kannst du jederzeit löschen. Er wird bei jedem Bauen neu erzeugt.

'use strict';

const fs = require('fs');
const path = require('path');
const seiten = require('./seiten.js');
const pub = require('./oeffentlich.js');

const ROOT = __dirname;
const FOLDERS = {
  bilder: /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(svg|png|jpe?g|webp|avif|ico)$/,
  schriften: /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(woff2|txt)$/
};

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

// Setzt die Adressen ein und fügt die Sicherheitsregel dieser Seite als Meta-Tag ein
function transform(html, rel, { origin, form }) {
  const formOrigin = /^https?:\/\//.test(form) ? new URL(form).origin : '';
  return seiten.finalize(html, { origin, form })
    .replace(/[ \t]*<!--[\s\S]*?-->[ \t]*\n?/g, '')        // meine Hinweise an dich gehören nicht in die fertige Seite
    .replace('<meta charset="utf-8">',
      `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${pub.policy(rel, { formOrigin })}">\n  <meta name="referrer" content="no-referrer">`);
}

function build(env = process.env) {
  const s = settings(env);

  // Sicherheitsnetz: Wir löschen nur Ordner, die eindeutig "docs…" heißen und nicht das Projekt selbst sind.
  if (!/^docs[\w-]*$/.test(path.basename(s.out)) || s.out === ROOT || ROOT.startsWith(s.out + path.sep)) {
    throw new Error(`Der Ordner ${s.out} ist nicht erlaubt (er muss "docs" heißen).`);
  }

  // Zuerst zusammensetzen: Stimmt etwas nicht, bricht das Bauen ab, bevor irgendetwas gelöscht wird.
  const result = seiten.renderAll({ mode: 'public', origin: s.origin });

  fs.rmSync(s.out, { recursive: true, force: true });
  fs.mkdirSync(s.out, { recursive: true });

  let count = 0;
  for (const [rel, content] of result.files) {
    const target = path.join(s.out, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, rel.endsWith('.html') ? transform(content, rel, s) : content);
    count++;
  }
  for (const file of pub.sharedFiles().filter((f) => /\.(css|js)$/.test(f))) {
    fs.copyFileSync(path.join(ROOT, file), path.join(s.out, file));
    count++;
  }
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
  const cfg = result.cfg;
  if (!s.origin) warnings.push('Die Adresse der Seite fehlt (GITHUB_REPO). Die Vorschau-Karte für LinkedIn funktioniert so nicht.');
  if (!s.form) warnings.push('Die Formular-Adresse fehlt (NGROK_DOMAIN). Das Formular kann so nichts senden.');
  if (!cfg.linkedin) warnings.push('Dein LinkedIn-Link fehlt (einstellungen.json). Die Seite zeigt deshalb keine LinkedIn-Knöpfe.');
  if (!cfg.rechtliches.geprueft) warnings.push('Impressum und Datenschutz sind noch Vorlagen (einstellungen.json, "rechtliches"). Vor dem Veröffentlichen ausfüllen und prüfen.');
  const hidden = Object.entries(cfg.sprachen).filter(([, ok]) => !ok).map(([code]) => code);
  if (hidden.length) warnings.push(`Nicht veröffentlicht (Entwurf oder nicht vorhanden): ${hidden.join(', ')}.`);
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
