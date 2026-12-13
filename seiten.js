// Setzt alle Seiten aus Vorlagen (vorlagen/), Texten (texte/<sprache>.json)
// und Einstellungen (einstellungen.json) zusammen.
//
//   npm run seiten             erzeugt alle Seiten neu
//   npm run seiten -- --pruefen  prüft nur, ob alles vollständig ist
//
// Warum so? Jeder Text steht genau einmal pro Sprache in einer Datei.
// Eine neue Sprache oder Seite ist dadurch eine Datei mehr, nicht ein Kopieren aller Seiten.
// Alle Texte werden beim Einsetzen entschärft (siehe vorlagen/html.js), sie können kein HTML einschleusen.

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const LANGS = ['de', 'en', 'es', 'ar'];                       // Reihenfolge im Sprachwechsler
const TOPICS = ['hallo', 'job', 'projekt', 'austausch'];      // gleiche Werte wie im Server

/* Verständliche Meldung für Menschen (kein Programmfehler) */
class Hinweis extends Error {}


/* 1. Welche Seiten gibt es? ------------------------------------------------ */
// langs: in welchen Sprachen es die Seite geben soll
// csp:   "form" = darf dem Kontaktformular schreiben, "strict" = darf gar nichts senden
// scripts: zusätzliche Skripte, die nur diese Seite braucht
const PAGES = {
  start: { file: 'index.html', langs: ['de', 'en', 'es', 'ar'], template: ['start'], csp: 'form', scripts: [] },
  notizbuch: { file: 'notizbuch.html', langs: ['de', 'en'], template: ['notizbuch'], csp: 'strict', scripts: ['notizbuch.js'] },
  impressum: { file: 'impressum.html', langs: ['de'], template: ['rechtliches', 'impressum'], csp: 'strict', scripts: [] },
  datenschutz: { file: 'datenschutz.html', langs: ['de'], template: ['rechtliches', 'datenschutz'], csp: 'strict', scripts: [] }
};

const outPath = (page, lang) => (lang === 'de' ? '' : `${lang}/`) + page.file;

// Relativer Link von einer Seite zur anderen, damit alles auch per Doppelklick funktioniert
function relativeHref(fromRel, toRel, anchor = '') {
  const from = path.posix.dirname(`/${fromRel}`);
  return path.posix.relative(from, `/${toRel}`) + anchor;
}


/* 2. Dateien lesen und prüfen --------------------------------------------- */
function readJson(file) {
  const rel = path.relative(ROOT, file);
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { throw new Hinweis(`Die Datei ${rel} fehlt oder lässt sich nicht lesen.`); }
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    let line = 0;
    let column = 0;
    const match = /line (\d+) column (\d+)/.exec(error.message);
    if (match) { line = Number(match[1]); column = Number(match[2]); }
    else {
      const position = /position (\d+)/.exec(error.message);
      if (position) {
        const before = text.slice(0, Number(position[1]));
        line = before.split('\n').length;
        column = before.length - before.lastIndexOf('\n');
      }
    }
    const where = line ? ` (Zeile ${line}, Spalte ${column})` : '';
    throw new Hinweis(`In ${rel} stimmt etwas nicht${where}. Meist fehlt ein Komma oder ein Anführungszeichen. Tipp: Schreib in Texten „so“ statt "so", denn das gerade Anführungszeichen beendet den Text.`);
  }
}

const DEFAULT_SETTINGS = {
  name: 'Adam J. O.',
  jahr: 2026,
  stand: 'Dezember 2026',
  linkedin: '',
  foto: '',
  standort: '',
  sprachen: { de: true, en: true, es: false, ar: false },
  vorlagen_sprachen: { de: true, en: true, es: false, ar: false },
  rechtliches: { name: '', strasse: '', ort: '', email: '', geprueft: false },
  ki_hinweis: false
};
const NESTED = ['sprachen', 'vorlagen_sprachen', 'rechtliches'];

const noControl = (v) => !/[\u0000-\u001f\u007f\u2028\u2029]/.test(v);

function normalizeLinkedin(value) {
  if (!value) return '';
  let url;
  try { url = new URL(value); } catch (e) { return null; }
  const host = url.hostname.toLowerCase();
  const ok = url.protocol === 'https:' && (host === 'linkedin.com' || host.endsWith('.linkedin.com')) && !url.username && !url.password;
  return ok ? url.href : null;
}

// Liest einstellungen.json. Ungültige Werte werden gemeldet und durch den Standard ersetzt.
function loadSettings(override = {}) {
  const file = path.join(ROOT, 'einstellungen.json');
  const user = fs.existsSync(file) ? readJson(file) : {};
  if (user === null || typeof user !== 'object' || Array.isArray(user)) {
    throw new Hinweis('einstellungen.json muss mit { beginnen und mit } enden.');
  }
  const problems = [];
  const cfg = { ...DEFAULT_SETTINGS };
  for (const key of NESTED) cfg[key] = { ...DEFAULT_SETTINGS[key] };

  const take = (source, label) => {
    for (const [key, value] of Object.entries(source)) {
      if (key.startsWith('_')) continue;                        // Notizen
      if (!Object.hasOwn(DEFAULT_SETTINGS, key)) { problems.push(`${label}: „${key}“ kenne ich nicht. Tippfehler?`); continue; }
      if (NESTED.includes(key)) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) { problems.push(`${label}: „${key}“ muss { … } sein.`); continue; }
        for (const [sub, subValue] of Object.entries(value)) {
          if (sub.startsWith('_')) continue;
          if (!Object.hasOwn(DEFAULT_SETTINGS[key], sub)) { problems.push(`${label}: „${key}.${sub}“ kenne ich nicht. Tippfehler?`); continue; }
          cfg[key][sub] = subValue;
        }
      } else {
        cfg[key] = value;
      }
    }
  };
  take(user, 'einstellungen.json');
  take(override, 'Einstellungen');

  const text = (value, max, label, fallback) => {
    if (typeof value === 'string' && value.trim().length <= max && noControl(value)) return value.trim();
    problems.push(`${label}: Bitte ein Text bis ${max} Zeichen, ohne Sonderzeichen.`);
    return fallback;
  };
  cfg.name = text(cfg.name, 60, 'name', DEFAULT_SETTINGS.name) || DEFAULT_SETTINGS.name;
  cfg.stand = text(cfg.stand, 40, 'stand', DEFAULT_SETTINGS.stand);
  cfg.standort = text(cfg.standort, 60, 'standort', '');
  if (!Number.isInteger(cfg.jahr) || cfg.jahr < 2000 || cfg.jahr > 2100) { problems.push('jahr: Bitte eine Jahreszahl wie 2026.'); cfg.jahr = DEFAULT_SETTINGS.jahr; }
  cfg.ki_hinweis = cfg.ki_hinweis === true;

  const linkedin = typeof cfg.linkedin === 'string' ? normalizeLinkedin(cfg.linkedin.trim()) : null;
  if (linkedin === null) { problems.push('linkedin: Das ist keine gültige LinkedIn-Adresse. Sie muss mit https:// beginnen und zu linkedin.com gehören.'); cfg.linkedin = ''; }
  else cfg.linkedin = linkedin;

  if (cfg.foto) {
    const fine = typeof cfg.foto === 'string' && /^bilder\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.(jpe?g|png|webp|avif)$/.test(cfg.foto);
    if (!fine) { problems.push('foto: Bitte so schreiben: bilder/adam.jpg (Datei im Ordner bilder).'); cfg.foto = ''; }
    else if (!fs.existsSync(path.join(ROOT, cfg.foto))) { problems.push(`foto: Die Datei ${cfg.foto} gibt es nicht. Lege sie in den Ordner bilder.`); cfg.foto = ''; }
  }

  for (const group of ['sprachen', 'vorlagen_sprachen']) {
    for (const lang of LANGS) {
      if (typeof cfg[group][lang] !== 'boolean') { problems.push(`${group}.${lang}: Bitte true oder false.`); cfg[group][lang] = DEFAULT_SETTINGS[group][lang]; }
    }
  }

  for (const key of ['name', 'strasse', 'ort', 'email']) {
    cfg.rechtliches[key] = text(cfg.rechtliches[key], 120, `rechtliches.${key}`, '');
  }
  if (cfg.rechtliches.email && !/^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[^\s@<>"]{2,}$/.test(cfg.rechtliches.email)) {
    problems.push('rechtliches.email: Das sieht nicht wie eine E-Mail-Adresse aus.');
    cfg.rechtliches.email = '';
  }
  cfg.rechtliches.geprueft = cfg.rechtliches.geprueft === true;

  return { cfg, problems };
}

// In Texten ist kein HTML erlaubt: es würde auf der Seite als Text auftauchen
function lintTexts(value, trail, label, problems) {
  if (typeof value === 'string') {
    if (/<[a-z!/]|&[a-z#0-9]+;/i.test(value)) problems.push(`${label}: In „${trail}“ steht HTML (< > oder &…;). Schreib den Text bitte ohne.`);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => lintTexts(item, `${trail}.${index}`, label, problems));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) lintTexts(item, trail ? `${trail}.${key}` : key, label, problems);
  }
}

// Prüft die Nachrichten-Vorlagen einer Sprache: nur bekannte Platzhalter, ausgeglichene [[ ]], kein HTML, nichts fehlt
const PLACEHOLDERS = ['greeting', 'closing', 'first', 'last', 'full', 'title', 'place', 'topic', 'next', 'date', 'me'];
function lintPack(pack, lang, problems) {
  const label = `texte/vorlagen.json (${lang})`;
  const check = (text, where) => {
    if (typeof text !== 'string' || !text.trim()) { problems.push(`${label}: „${where}“ fehlt.`); return; }
    if (/<[a-z!/]|&[a-z#0-9]+;/i.test(text)) problems.push(`${label}: In „${where}“ steht HTML. Schreib den Text bitte ohne.`);
    if ((text.match(/\[\[/g) || []).length !== (text.match(/\]\]/g) || []).length) problems.push(`${label}: In „${where}“ passen die doppelten eckigen Klammern nicht zusammen.`);
    for (const match of text.matchAll(/\{(\w*)\}/g)) {
      if (!PLACEHOLDERS.includes(match[1])) problems.push(`${label}: In „${where}“ kenne ich {${match[1]}} nicht.`);
    }
  };
  check(pack.label, 'label');
  for (const key of ['formal_f', 'formal_m', 'formal_n', 'casual']) check(pack.greeting && pack.greeting[key], `greeting.${key}`);
  for (const tone of ['formal', 'casual']) check(pack.closing && pack.closing[tone], `closing.${tone}`);
  for (const id of ['thanks', 'request', 'nudge', 'update']) {
    for (const part of ['subject', 'formal', 'casual']) check(pack.templates && pack.templates[id] && pack.templates[id][part], `templates.${id}.${part}`);
  }
}

// Zugriff auf Texte mit Punkt-Schreibweise, z. B. t('hero.lead'). Fehlendes wird gesammelt.
function makeTexts(texts, label, missing) {
  const get = (key) => {
    let current = texts;
    for (const part of key.split('.')) {
      if (current === null || typeof current !== 'object' || !Object.hasOwn(current, part)) { missing.add(`${label}: ${key}`); return undefined; }
      current = current[part];
    }
    return current;
  };
  return {
    has: (key) => { let c = texts; for (const part of key.split('.')) { if (c === null || typeof c !== 'object' || !Object.hasOwn(c, part)) return false; c = c[part]; } return true; },
    t: (key) => {
      const value = get(key);
      if (value === undefined) return '';
      if (typeof value !== 'string') { missing.add(`${label}: ${key} (sollte ein Text sein)`); return ''; }
      return value;
    },
    list: (key) => {
      const value = get(key);
      if (value === undefined) return [];
      if (!Array.isArray(value)) { missing.add(`${label}: ${key} (sollte eine Liste sein)`); return []; }
      return value;
    },
    obj: (key) => {
      const value = get(key);
      if (value === undefined) return {};
      if (value === null || typeof value !== 'object' || Array.isArray(value)) { missing.add(`${label}: ${key} (sollte ein Block { … } sein)`); return {}; }
      return value;
    }
  };
}


/* 3. Seiten erzeugen ------------------------------------------------------- */
function clearTemplateCache() {
  const folder = path.join(ROOT, 'vorlagen') + path.sep;
  for (const key of Object.keys(require.cache)) if (key.startsWith(folder)) delete require.cache[key];
}

function loadTemplate([name, exportName]) {
  const mod = require(path.join(ROOT, 'vorlagen', `${name}.js`));
  const fn = exportName ? mod[exportName] : mod;
  if (typeof fn !== 'function') throw new Error(`Die Vorlage ${name}${exportName ? `.${exportName}` : ''} ist keine Funktion.`);
  return fn;
}

function renderAll({ mode = 'dev', origin = '', settings = {} } = {}) {
  clearTemplateCache();
  const { html: htmlTools, escapeHtml } = require('./vorlagen/html.js');
  void htmlTools; void escapeHtml;

  const problems = [];
  const notes = [];
  const missing = new Set();
  const { cfg, problems: settingProblems } = loadSettings(settings);
  problems.push(...settingProblems);

  const texts = {};
  for (const lang of LANGS) {
    const file = path.join(ROOT, 'texte', `${lang}.json`);
    if (!fs.existsSync(file)) {
      if (mode === 'public' && cfg.sprachen[lang] === true) problems.push(`sprachen.${lang} steht auf true, aber texte/${lang}.json fehlt.`);
      continue;
    }
    texts[lang] = readJson(file);
    lintTexts(texts[lang], '', `texte/${lang}.json`, problems);
    for (const key of ['label', 'locale', 'switch_label']) {
      if (!texts[lang].meta || typeof texts[lang].meta[key] !== 'string') problems.push(`texte/${lang}.json: „meta.${key}“ fehlt.`);
    }
  }

  // Nachrichten-Vorlagen des Notizbuchs: in der veröffentlichten Seite nur die Sprachen, die du als geprüft markiert hast
  const templateSets = {};
  const packFile = path.join(ROOT, 'texte', 'vorlagen.json');
  if (fs.existsSync(packFile)) {
    const all = readJson(packFile);
    for (const lang of LANGS) {
      if (!all[lang]) {
        if (mode === 'public' && cfg.vorlagen_sprachen[lang] === true) problems.push(`vorlagen_sprachen.${lang} steht auf true, aber texte/vorlagen.json hat keine Vorlagen dafür.`);
        continue;
      }
      lintPack(all[lang], lang, problems);
      const reviewed = cfg.vorlagen_sprachen[lang] === true;
      if (mode === 'public' && !reviewed) continue;
      const { label, greeting, closing, templates } = all[lang];
      templateSets[lang] = { draft: !reviewed, label, greeting, closing, templates };
    }
  }

  // In der veröffentlichten Seite kommen nur geprüfte Sprachen vor. Beim Arbeiten siehst du auch Entwürfe.
  const usable = (lang) => Boolean(texts[lang]) && (mode === 'dev' || cfg.sprachen[lang] === true);
  const langsOf = (id) => PAGES[id].langs.filter(usable);
  const resolveLang = (id, wanted) => {
    const langs = langsOf(id);
    if (langs.includes(wanted)) return wanted;
    for (const fallback of ['en', 'de']) if (langs.includes(fallback)) return fallback;
    return langs[0];
  };

  const files = new Map();

  for (const [id, page] of Object.entries(PAGES)) {
    for (const lang of langsOf(id)) {
      const rel = outPath(page, lang);
      const label = `texte/${lang}.json`;
      const own = makeTexts(texts[lang], label, missing);
      const c = {
        pageId: id,
        lang,
        dir: texts[lang].meta && texts[lang].meta.dir === 'rtl' ? 'rtl' : 'ltr',
        mode,
        origin,
        rel,
        cfg,
        year: cfg.jahr,
        brandName: cfg.name.replace(/\.$/, ''),
        photo: cfg.foto,
        isDraft: mode === 'dev' && cfg.sprachen[lang] !== true,
        availableLangs: langsOf(id),
        asset: (file) => '../'.repeat(rel.split('/').length - 1) + file,
        href: (target, wanted = lang, anchor = '') => relativeHref(rel, outPath(PAGES[target], resolveLang(target, wanted)), anchor),
        switchLabel: (other) => (texts[other] && texts[other].meta ? texts[other].meta.switch_label : other),
        vcard: Boolean(origin || cfg.linkedin),
        templateSets,
        // "Deutsch, Englisch und Spanisch": nennt nur die Vorlagen-Sprachen, die es auf dieser Seite wirklich gibt
        templateLangNames: () => {
          const names = own.obj('ui.lang_names');
          const list = Object.keys(templateSets).map((code) => names[code] || code);
          return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${own.t('ui.and')} ${list[list.length - 1]}`;
        },
        ...own
      };
      try {
        files.set(rel, loadTemplate(page.template)(c).text);
      } catch (error) {
        problems.push(`Die Seite ${rel} konnte nicht gebaut werden: ${error.message}`);
      }
    }
  }

  // Fehlende Texte: in einer geprüften Sprache ist das ein Fehler, in einem Entwurf nur eine Notiz
  for (const entry of missing) {
    const lang = entry.slice(entry.indexOf('/') + 1, entry.indexOf('.json'));
    (cfg.sprachen[lang] === true || mode === 'public' ? problems : notes).push(`Es fehlt: ${entry}`);
  }

  const card = vcard(cfg, origin);
  if (card) files.set('kontakt.vcf', card);

  if (mode === 'public' && problems.length) {
    throw new Hinweis(`Die Seiten sind noch nicht in Ordnung:\n  - ${problems.join('\n  - ')}`);
  }
  return { files, problems, notes, cfg };
}

// Visitenkarte zum Speichern im Adressbuch (nur, was ohnehin öffentlich auf der Seite steht)
function vcard(cfg, origin) {
  if (!origin && !cfg.linkedin) return '';
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
  const [given, ...rest] = cfg.name.split(' ');
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(rest.join(' '))};${esc(given)};;;`, `FN:${esc(cfg.name)}`];
  let item = 0;
  if (origin) { item += 1; lines.push(`item${item}.URL:${origin}/`, `item${item}.X-ABLabel:Webseite`); }
  if (cfg.linkedin) { item += 1; lines.push(`item${item}.URL:${cfg.linkedin}`, `item${item}.X-ABLabel:LinkedIn`); }
  lines.push('END:VCARD');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// vCard-Zeilen dürfen höchstens 75 Byte lang sein, längere werden umgebrochen
function fold(line) {
  const out = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > limit) { out.push(current); current = ' '; bytes = 1; limit = 75; }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n');
}


/* 4. Letzter Schliff und Speichern ---------------------------------------- */
// Setzt die echten Adressen ein. Wird vom Server (beim Arbeiten) und beim Bauen benutzt.
function finalize(text, { origin = '', form = '/api/contact' } = {}) {
  let out = text.replaceAll('__ORIGIN__', origin).replaceAll('__FORMULAR__', form);
  if (out.includes('class="qr-slot"')) {
    out = out.replace(/<div class="qr-slot" data-qr="(\/[A-Za-z0-9/_.-]*)" data-label="([^"]*)"><\/div>/g, (match, target, label) => {
      if (!origin) return '<div class="qr-slot"></div>';
      const { qrSvg } = require('./qr.js');
      return `<div class="qr-slot">${qrSvg(origin + target, { label })}</div>`;
    });
  }
  return out;
}

// Schreibt nur Dateien, die sich wirklich geändert haben (sonst lädt der Browser unnötig neu)
function writeAll(files, root = ROOT) {
  let changed = 0;
  for (const [rel, content] of files) {
    if (rel.includes('..') || path.isAbsolute(rel)) throw new Error(`Unzulässiger Pfad: ${rel}`);
    const target = path.join(root, rel);
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);
    let same = false;
    try { same = fs.readFileSync(target).equals(buffer); } catch (e) { /* neu */ }
    if (same) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buffer);
    changed += 1;
  }
  return changed;
}

// Gibt es Seiten im Projekt, die früher erzeugt wurden und jetzt nicht mehr dazugehören?
function staleFiles(files, root = ROOT) {
  const stale = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || ['node_modules', 'daten', 'docs', 'werkzeuge', 'vorlagen', 'texte', 'audio', 'bilder', 'schriften'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) {
        const rel = path.relative(root, full).split(path.sep).join('/');
        if (!files.has(rel) && fs.readFileSync(full, 'utf8').includes('AUTOMATISCH ERZEUGT')) stale.push(rel);
      }
    }
  };
  walk(root);
  return stale;
}

module.exports = { PAGES, LANGS, TOPICS, Hinweis, renderAll, writeAll, finalize, vcard, loadSettings, readJson, outPath, staleFiles, lintPack };


/* 5. Aufruf im Terminal: npm run seiten ----------------------------------- */
if (require.main === module) {
  const checkOnly = process.argv.includes('--pruefen');
  try {
    const result = renderAll({ mode: 'dev' });
    const changed = checkOnly ? 0 : writeAll(result.files);
    console.log(`\n  ${result.files.size} Dateien ${checkOnly ? 'geprüft' : `erzeugt (${changed} davon geändert)`}.`);
    result.notes.forEach((note) => console.log(`  Notiz: ${note}`));
    result.problems.forEach((problem) => console.log(`  Achtung: ${problem}`));
    staleFiles(result.files).forEach((rel) => console.log(`  Hinweis: ${rel} wird nicht mehr erzeugt. Du kannst die Datei löschen.`));
    console.log('');
    process.exit(result.problems.length ? 1 : 0);
  } catch (error) {
    console.error(`\n  ${error instanceof Hinweis ? error.message : error.stack}\n`);
    process.exit(1);
  }
}
