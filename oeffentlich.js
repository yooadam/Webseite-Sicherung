// Eine gemeinsame Liste: Was darf Besuchern ausgeliefert werden, und welche Sicherheitsregeln gelten?
// Server (beim Arbeiten) und Build (für GitHub Pages) benutzen genau diese Datei.
// So kann der eine nie etwas erlauben, was der andere verbietet.

'use strict';

const path = require('path');
const { PAGES, LANGS } = require('./seiten.js');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.vcf': 'text/vcard; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg'
};

const pageScripts = () => [...new Set(Object.values(PAGES).flatMap((page) => page.scripts))];
const sharedFiles = () => ['style.css', 'script.js', 'boot.js', 'kontakt.vcf', ...pageScripts()];

// Nur diese Pfade gibt es für Besucher. Alles andere ist 404 (nie .env, daten, .git, Server-Dateien, Texte).
function isPublic(rel) {
  rel = rel.replace(/^\/+/, '');
  return (
    /^(?:(?:en|es|ar)\/)?[a-z0-9-]+\.html$/.test(rel) ||                                                      // Seiten
    sharedFiles().includes(rel) ||                                                                            // Stil, Skripte, Kontaktkarte
    /^bilder\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:svg|png|jpe?g|webp|avif|ico)$/.test(rel) ||                    // Bilder
    /^schriften\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:woff2|txt)$/.test(rel) ||                                   // Schriften und ihre Lizenz
    /^audio\/[a-z0-9][a-z0-9-]*\.(?:m4a|mp3)$/.test(rel)                                                      // eigene Aufnahmen
  );
}

// Zu welcher Sprache gehört der Pfad? ("en/index.html" -> "en", "index.html" -> "de")
function languageOf(rel) {
  const first = rel.replace(/^\/+/, '').split('/')[0];
  return rel.replace(/^\/+/, '').includes('/') && LANGS.includes(first) ? first : 'de';
}

// Welche Regel gilt für diese Seite? "form" darf dem Kontaktformular schreiben, "strict" darf gar nichts senden.
function pageKind(rel) {
  const name = path.posix.basename(rel);
  const page = Object.values(PAGES).find((p) => p.file === name);
  return page ? page.csp : 'strict';
}

// Content-Security-Policy: der Browser führt nur aus und lädt nur, was hier ausdrücklich erlaubt ist.
// Auf den Werkzeug-Seiten steht connect-src auf 'none': Dort kann technisch nichts ins Netz gesendet werden.
function policy(rel, { formOrigin = '' } = {}) {
  const rules = [
    "default-src 'none'",
    "img-src 'self'",
    "style-src 'self'",
    "script-src 'self'",
    "font-src 'self'",
    "media-src 'self'",
    "base-uri 'none'",
    "object-src 'none'"
  ];
  if (pageKind(rel) === 'form') {
    rules.push(`connect-src 'self'${formOrigin ? ` ${formOrigin}` : ''}`, "form-action 'self'");
  } else {
    rules.push("connect-src 'none'", "form-action 'none'");
  }
  return rules.join('; ');
}

module.exports = { TYPES, isPublic, languageOf, pageKind, policy, sharedFiles, pageScripts };
