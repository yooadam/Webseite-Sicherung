// Gemeinsame Teile aller Seiten: Kopf (head), Kopfzeile, Fußzeile, Icons, Sprachwechsel.
// Texte kommen aus texte/<sprache>.json, Einstellungen aus einstellungen.json.

'use strict';

const { html, raw, jsonBlock } = require('./html.js');

/* Icons: einmal definiert, überall mit <use href="#i-..."> benutzt */
const ICONS = {
  arrow: '<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></symbol>',
  ext: '<symbol id="i-ext" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></symbol>',
  up: '<symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6"/></symbol>',
  check: '<symbol id="i-check" viewBox="0 0 24 24"><path d="m20 6-11 11-5-5"/></symbol>',
  plus: '<symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>',
  close: '<symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>'
};

const sprite = (names) => html`<svg class="sprite" aria-hidden="true" focusable="false">
    ${raw(names.map((name) => ICONS[name]).join('\n    '))}
  </svg>`;

const icon = (name) => html`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/* Kopf der Seite (alles, was nicht sichtbar ist) */
function head(c, { title, description = '', share = false, form = false }) {
  const alternates = c.availableLangs.length > 1
    ? c.availableLangs.map((lang) => html`\n  <link rel="alternate" hreflang="${lang}" href="${c.href(c.pageId, lang)}">`)
    : '';
  return html`<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>${description ? html`\n  <meta name="description" content="${description}">` : ''}
  <meta name="robots" content="noindex, nofollow, noarchive">
  <meta name="theme-color" content="#ffffff">${form ? html`\n  <meta name="formular-adresse" content="__FORMULAR__">` : ''}${share ? html`

  <meta property="og:type" content="website">
  <meta property="og:locale" content="${c.t('meta.locale')}">
  <meta property="og:site_name" content="${c.cfg.name}">
  <meta property="og:title" content="${c.t('seo.og_title')}">
  <meta property="og:description" content="${c.t('seo.og_description')}">
  <meta property="og:url" content="__ORIGIN__/${c.lang === 'de' ? '' : `${c.lang}/`}">
  <meta property="og:image" content="__ORIGIN__/bilder/og-bild.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${c.t('seo.og_alt')}">
  <meta name="twitter:card" content="summary_large_image">
` : ''}${alternates}
  <link rel="icon" href="${c.asset('bilder/favicon.svg')}" type="image/svg+xml">
  <link rel="preload" href="${c.asset('schriften/bricolage-grotesque.woff2')}" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${c.asset('schriften/hanken-grotesk.woff2')}" as="font" type="font/woff2" crossorigin>
  <script src="${c.asset('boot.js')}"></script>
  <link rel="stylesheet" href="${c.asset('style.css')}">
</head>`;
}

/* Sprachwechsel: zeigt nur Sprachen, in denen es genau diese Seite gibt */
function langSwitch(c) {
  if (c.availableLangs.length < 2) return '';
  // Der Name für Screenreader beginnt mit dem sichtbaren Kürzel ("EN – Switch to English"), so wie es WCAG 2.5.3 verlangt
  return html`<nav class="lang" aria-label="${c.t('ui.lang_aria')}">
          ${c.availableLangs.map((lang) => lang === c.lang
    ? html`<span aria-current="true">${lang.toUpperCase()}</span>`
    : html`<a href="${c.href(c.pageId, lang)}" hreflang="${lang}" lang="${lang}" aria-label="${lang.toUpperCase()} – ${c.switchLabel(lang)}">${lang.toUpperCase()}</a>`)}
        </nav>`;
}

/* Kopfzeile der Startseite (mit Menü zu den Abschnitten) */
function mainHeader(c, items) {
  const links = items.map((item) => html`<a href="#${item.id}">${c.t(item.label)}</a>`);
  return html`<header class="header" data-header>
    <div class="wrap header__inner">
      <a class="brand" href="#start" aria-label="${c.t('ui.brand_aria')}">${c.brandName}<span>.</span></a>

      <nav class="nav" aria-label="${c.t('ui.nav_aria')}">
        ${links}
      </nav>

      <div class="header__right">
        ${langSwitch(c)}
        <a class="btn btn--primary btn--small" href="#contact">${c.t('ui.write')}</a>
        <button class="burger" type="button" aria-expanded="false" aria-controls="menu" aria-label="${c.t('ui.menu_open')}" data-burger>
          <span></span><span></span>
        </button>
      </div>
    </div>

    <div class="menu" id="menu" data-menu>
      ${links}
      <a class="btn btn--primary" href="#contact">${c.t('ui.write')}</a>
    </div>
  </header>`;
}

/* Kopfzeile der anderen Seiten: Name, Sprachwechsel, zurück zur Startseite */
function subHeader(c) {
  const back = html`<a class="btn btn--ghost btn--small" href="${c.href('start')}">${c.t('ui.home')}</a>`;
  const switcher = langSwitch(c);
  return html`<header class="header" data-header>
    <div class="wrap header__inner">
      <a class="brand" href="${c.href('start')}" aria-label="${c.t('ui.brand_home_aria')}">${c.brandName}<span>.</span></a>
      ${switcher ? html`<div class="header__right">
        ${switcher}
        ${back}
      </div>` : back}
    </div>
  </header>`;
}

/* Fußzeile */
function footer(c, { current = '', linkedin = true } = {}) {
  const german = c.lang === 'de' ? '' : raw(' lang="de"');
  const legal = (page, label) => html`<a href="${c.href(page, 'de')}"${german}${current === page ? raw(' aria-current="page"') : ''}>${label}</a>`;
  return html`<footer class="footer">
    <div class="wrap footer__inner">
      <p>© ${c.year} ${c.cfg.name}</p>
      <nav class="footer__nav" aria-label="${c.t('ui.legal_aria')}">
        ${legal('impressum', c.t('ui.impressum'))}
        ${legal('datenschutz', c.t('ui.datenschutz'))}${linkedin && c.cfg.linkedin ? html`
        <a href="${c.cfg.linkedin}" target="_blank" rel="noopener noreferrer">${c.t('ui.linkedin')}</a>` : ''}
      </nav>
      <button class="to-top" type="button" data-to-top>${c.t('ui.to_top')} ${icon('up')}</button>
    </div>
  </footer>`;
}

/* Hinweis auf Entwürfe (gibt es nur beim Arbeiten, nie auf der veröffentlichten Seite) */
function draftBanner(c) {
  if (!c.isDraft) return '';
  return html`<p class="draft-banner" role="note" lang="de" dir="ltr"><strong>ENTWURF</strong> · Diese Sprache ist noch nicht geprüft und wird nicht veröffentlicht. Prüfe jede Zeile, dann setze in einstellungen.json bei „sprachen“ den Wert für „${c.lang}“ auf true.</p>`;
}

/* Texte, die das Skript der Seite braucht (Menü, Formular, Meldungen) */
function scriptTexts(c, extra = {}) {
  const texts = { ...c.obj('js'), ...extra };
  delete texts.failed_linkedin;          // nur Vorlage für "failed", gehört nicht als Rest in die Seite
  return jsonBlock('js-texte', texts);
}

/* Ganze Seite zusammensetzen */
function page(c, { headHtml, icons, headerHtml, main, footerHtml, scripts = [], textsExtra = {}, mainId = 'content', mainClass = '' }) {
  const dir = c.dir === 'rtl' ? raw(' dir="rtl"') : '';
  return html`<!DOCTYPE html>
<!-- AUTOMATISCH ERZEUGT aus vorlagen/ und texte/. Nicht von Hand ändern, sonst gehen die Änderungen beim nächsten Start verloren. Texte ändern: texte/${c.lang}.json -->
<html lang="${c.lang}"${dir}>
${headHtml}

<body>
  ${draftBanner(c)}
  ${sprite(icons)}

  <a class="skip" href="#${mainId}">${c.t('ui.skip')}</a>

  ${headerHtml}

  <main id="${mainId}"${mainClass ? html` class="${mainClass}"` : ''}>
${main}
  </main>

  ${footerHtml}

  ${scriptTexts(c, textsExtra)}
  ${scripts.map((src) => html`<script src="${c.asset(src)}"></script>\n  `)}
</body>
</html>
`;
}

module.exports = { sprite, icon, head, langSwitch, mainHeader, subHeader, footer, draftBanner, scriptTexts, page };
