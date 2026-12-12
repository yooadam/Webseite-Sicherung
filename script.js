/* ==========================================================================
   Adam J. O. – script.js  (das Verhalten der Seite)

   Inhalt:  1 Hilfen · 2 Kopfzeile & Menü · 3 Einblenden & Zeitstrahl
            4 Formular · 5 Start
   ========================================================================== */
'use strict';


/* 1. Hilfen --------------------------------------------------------------- */
const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lang = document.documentElement.lang === 'en' ? 'en' : 'de';

// Texte, die das Skript selbst anzeigt
const TEXT = {
  de: {
    menuOpen: 'Menü öffnen',
    menuClose: 'Menü schließen',
    name: 'Wie darf ich dich nennen?',
    email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
    message: 'Erzähl mir kurz, worum es geht (mindestens 10 Zeichen).',
    sending: 'Wird gesendet …',
    failed: 'Das hat leider nicht geklappt. Bitte versuch es später noch einmal oder schreib mir auf LinkedIn.',
    tooMany: 'Das waren gerade viele Nachrichten. Bitte warte ein paar Minuten und versuch es dann erneut.'
  },
  en: {
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    name: 'What should I call you?',
    email: 'Please enter a valid email address.',
    message: 'Tell me briefly what it is about (at least 10 characters).',
    sending: 'Sending …',
    failed: 'Sorry, that did not work. Please try again later or write to me on LinkedIn.',
    tooMany: 'That was a lot of messages in a short time. Please wait a few minutes and try again.'
  }
}[lang];


/* 2. Kopfzeile & Menü ----------------------------------------------------- */
function initHeader() {
  const header = $('[data-header]');
  if (!header) return;
  const update = () => header.classList.toggle('is-scrolled', scrollY > 8);
  update();
  addEventListener('scroll', update, { passive: true });

  const toTop = $('[data-to-top]');
  if (toTop) toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
}

function initMenu() {
  const header = $('[data-header]');
  const burger = $('[data-burger]');
  const menu = $('[data-menu]');
  if (!header || !burger || !menu) return;

  const setOpen = (open) => {
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? TEXT.menuClose : TEXT.menuOpen);
  };
  burger.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  document.addEventListener('click', (e) => { if (!header.contains(e.target)) setOpen(false); });
  matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
}

// Markiert in der Navigation den Bereich, in dem du gerade bist
function initNav() {
  const links = $$('.nav a');
  if (!links.length || !('IntersectionObserver' in window)) return;
  const ids = ['#start', ...links.map((a) => a.getAttribute('href'))];
  const sections = ids.map((id) => $(id)).filter(Boolean);

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
}


/* 3. Einblenden & Zeitstrahl ---------------------------------------------- */
function initReveal() {
  const items = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  items.forEach((el) => io.observe(el));
}

// Die grüne Linie im Zeitstrahl wächst beim Scrollen mit
function initTimeline() {
  const timeline = $('[data-timeline]');
  if (!timeline) return;
  let queued = false;
  const update = () => {
    queued = false;
    const r = timeline.getBoundingClientRect();
    const p = clamp((innerHeight * 0.72 - r.top) / r.height, 0, 1);
    timeline.style.setProperty('--p', p.toFixed(3));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  update();
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
}

// Klick auf eine Zeile bei "Was ich suche" wählt das passende Thema im Formular
function initAsks() {
  const select = $('#f-thema');
  if (!select) return;
  $$('[data-thema]').forEach((a) => a.addEventListener('click', () => { select.value = a.dataset.thema; }));
}

// Wer "weniger Bewegung" eingestellt hat, bekommt auch keine wandernde Reise-Animation
function initRoute() {
  if (!reduceMotion) return;
  $$('svg.route').forEach((svg) => { if (svg.pauseAnimations) svg.pauseAnimations(); });
}


/* 4. Formular ------------------------------------------------------------- */
function initForm() {
  const form = $('[data-form]');
  if (!form) return;
  const status = $('[data-status]', form);
  const success = $('[data-success]');
  const submit = $('button[type="submit"]', form);
  const field = (name) => form.elements.namedItem(name);
  const started = Date.now();   // Seit wann ist die Seite offen? (Bots senden sofort)

  // Wohin geht die Nachricht? Lokal und im Online-Modus an den eigenen Server, bei GitHub Pages an deine Tunnel-Adresse.
  const meta = $('meta[name="formular-adresse"]');
  const configured = meta ? meta.content.trim() : '';
  const endpoint = /^https?:\/\/\S+$/.test(configured) ? configured : '/api/contact';

  const rules = {
    name: (v) => v.trim().length >= 2,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && v.trim().length <= 120,
    nachricht: (v) => v.trim().length >= 10
  };
  const messages = { name: TEXT.name, email: TEXT.email, nachricht: TEXT.message };
  const names = Object.keys(rules);

  const check = (name) => {
    const input = field(name);
    const ok = rules[name](input.value);
    $(`#e-${name}`).textContent = ok ? '' : messages[name];
    input.setAttribute('aria-invalid', String(!ok));
    return ok;
  };

  names.forEach((name) => {
    const input = field(name);
    input.addEventListener('blur', () => { if (input.value) check(name); });
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') check(name); });
  });

  const showSuccess = () => {
    const first = field('name').value.trim().split(/\s+/)[0];
    $('[data-name]', success).textContent = first ? `, ${first}` : '';
    form.hidden = true;
    success.hidden = false;
    success.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.textContent = '';
    const results = names.map(check);
    if (results.includes(false)) { field(names[results.indexOf(false)]).focus(); return; }

    const label = submit.innerHTML;
    submit.disabled = true;
    submit.textContent = TEXT.sending;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: field('name').value,
          email: field('email').value,
          thema: field('thema').value,
          nachricht: field('nachricht').value,
          website: field('website').value,   // Spam-Falle: bei Menschen immer leer
          t: Date.now() - started,
          lang
        })
      });
      if (response.ok) { showSuccess(); return; }
      status.textContent = response.status === 429 ? TEXT.tooMany : TEXT.failed;
    } catch (error) {
      status.textContent = TEXT.failed;
    }
    submit.disabled = false;
    submit.innerHTML = label;
  });
}


/* 5. Start ---------------------------------------------------------------- */
// Jede Funktion läuft für sich: Geht eine kaputt, funktionieren die anderen weiter.
[initHeader, initMenu, initNav, initReveal, initTimeline, initAsks, initRoute, initForm].forEach((fn) => {
  try { fn(); } catch (error) { console.error(`[${fn.name}]`, error); }
});
