/* ==========================================================================
   Adam J. O. – script.js  (das Verhalten der Seite)

   Inhalt:  1 Hilfen · 2 Hell/Dunkel & Akzentfarbe · 3 Intro, Text-Effekte, Einblenden
            4 Kopfzeile, Navigation, Menü · 5 Hero (Punkte-Gitter) · 6 Laufband
            7 Mauszeiger · 8 Hover-Effekte · 9 Zahlen & Text-Lauflicht
            10 Projekte · 11 Stimmen · 12 Kontakt · 13 Start
   ========================================================================== */
'use strict';


/* 1. Hilfen --------------------------------------------------------------- */
const root = document.documentElement;
const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

function save(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* z. B. privater Modus: egal */ }
}

let toastTimer;
function toast(message) {
  const el = $('.toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

// Liest eine CSS-Farbe (#hex oder rgb) und gibt [r, g, b] zurück
function parseColor(value) {
  value = (value || '').trim();
  let m = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  m = value.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  return [255, 255, 255];
}
const mixColor = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Ein gemeinsamer "Scroll-Takt": alle Scroll-Effekte hängen sich hier ein
const scrollTasks = [];
let scrollQueued = false;
function runScrollTasks() { scrollQueued = false; scrollTasks.forEach((fn) => fn()); }
function queueScrollTasks() { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(runScrollTasks); } }
function onScroll(fn) { scrollTasks.push(fn); fn(); }
addEventListener('scroll', queueScrollTasks, { passive: true });
addEventListener('resize', queueScrollTasks);


/* 2. Hell/Dunkel & Akzentfarbe -------------------------------------------- */
function initTheme() {
  const button = $('[data-theme-toggle]');
  const meta = $('meta[name="theme-color"]');
  const barColor = { dark: '#0a0a0b', light: '#f3f0e8' };
  const sync = () => { if (meta) meta.content = barColor[root.dataset.theme] || barColor.dark; };
  sync();
  if (!button) return;

  button.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    const apply = () => {
      root.dataset.theme = next;
      save('theme', next);
      sync();
      window.dispatchEvent(new Event('themechange'));
    };

    // Wenn der Browser es kann: runder Übergang, der vom Knopf aus aufgeht
    if (!document.startViewTransition || reduceMotion) { apply(); return; }
    const r = button.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(apply);
    transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 800, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
  });
}

function initAccent() {
  const palette = $('[data-palette]');
  const toggle = $('[data-palette-toggle]');
  const dots = $$('[data-accent-choice]');
  if (!palette || !toggle) return;

  const mark = () => dots.forEach((d) => d.setAttribute('aria-checked', String(d.dataset.accentChoice === root.dataset.accent)));
  const setOpen = (open) => {
    palette.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  mark();

  toggle.addEventListener('click', () => setOpen(!palette.classList.contains('is-open')));
  dots.forEach((dot) => dot.addEventListener('click', () => {
    root.dataset.accent = dot.dataset.accentChoice;
    save('accent', dot.dataset.accentChoice);
    mark();
    window.dispatchEvent(new Event('themechange'));
    toast(`Akzentfarbe: ${dot.getAttribute('aria-label')}`);
  }));
  document.addEventListener('click', (e) => { if (!palette.contains(e.target)) setOpen(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
}


/* 3. Intro, Text-Effekte, Einblenden -------------------------------------- */
// Zerlegt einen Text in einzelne Buchstaben (für den Intro-Effekt)
function splitChars(el) {
  const text = el.textContent;
  el.textContent = '';
  [...text].forEach((ch, i) => {
    const span = document.createElement('span');
    span.className = 'char';
    span.style.setProperty('--i', i);
    span.textContent = ch === ' ' ? '\u00A0' : ch;   // geschütztes Leerzeichen, sonst verschwindet die Lücke
    el.append(span);
  });
}

// Zerlegt Überschriften in Wörter, die von unten hochrutschen (behält <em> & Co.)
function splitWords(el) {
  let index = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const mask = document.createElement('span');
          mask.className = 'word';
          const inner = document.createElement('span');
          inner.className = 'word__inner';
          inner.style.setProperty('--i', index++);
          inner.textContent = part;
          mask.append(inner);
          frag.append(mask);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    });
  };
  walk(el);
}

function initIntro() {
  $$('[data-chars]').forEach(splitChars);
  const ready = () => root.classList.add('is-ready');
  if (reduceMotion) { ready(); return; }
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise((resolve) => setTimeout(resolve, 1500))])
    .then(() => requestAnimationFrame(() => requestAnimationFrame(ready)));
}

function initRotator() {
  const el = $('[data-rotator]');
  if (!el || reduceMotion) return;
  const items = $$('.rotator__item', el);
  if (items.length < 2) return;
  let i = 0;
  setInterval(() => {
    const prev = items[i];
    i = (i + 1) % items.length;
    prev.classList.remove('is-active');
    prev.classList.add('is-out');
    items[i].classList.remove('is-out');
    items[i].classList.add('is-active');
    setTimeout(() => prev.classList.remove('is-out'), 900);
  }, 2800);
}

// Blendet Elemente ein, sobald sie ins Bild scrollen
function initReveal() {
  $$('[data-split]').forEach(splitWords);
  const items = $$('[data-reveal], [data-split]');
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
  }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
  items.forEach((el) => io.observe(el));
}

function initClock() {
  const el = $('[data-clock]');
  if (!el) return;
  const format = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  const tick = () => { el.textContent = format.format(new Date()); };
  tick();
  setInterval(tick, 15000);
}


/* 4. Kopfzeile, Navigation, Menü ------------------------------------------ */
function initHeader() {
  const header = $('[data-header]');
  const bar = $('.progress');
  const hero = $('[data-hero]');
  if (!header) return;
  let last = scrollY;

  onScroll(() => {
    const y = scrollY;
    const max = root.scrollHeight - innerHeight;
    if (bar) bar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : '0');
    header.classList.toggle('is-scrolled', y > 24);

    if (hero) hero.style.setProperty('--hero-p', clamp(y / hero.offsetHeight, 0, 1).toFixed(3));

    // Beim Runterscrollen verschwindet die Leiste, beim Hochscrollen kommt sie wieder
    const delta = y - last;
    if (Math.abs(delta) > 6) {
      if (!root.classList.contains('menu-open')) header.classList.toggle('is-hidden', delta > 0 && y > 480);
      last = y;
    }
  });

  const toTop = $('[data-to-top]');
  if (toTop) toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
}

function initNav() {
  const list = $('[data-nav]');
  if (!list) return;
  const links = $$('a', list);
  const pill = document.createElement('span');
  pill.className = 'nav__pill';
  pill.setAttribute('aria-hidden', 'true');
  list.append(pill);
  let active = null;

  const place = (link) => {
    if (!link) { pill.style.opacity = '0'; return; }
    const first = pill.style.opacity !== '1';
    if (first) pill.style.transition = 'none';
    pill.style.setProperty('--x', `${link.offsetLeft}px`);
    pill.style.setProperty('--w', `${link.offsetWidth}px`);
    pill.style.opacity = '1';
    if (first) { void pill.offsetWidth; pill.style.transition = ''; }
  };

  links.forEach((a) => {
    a.addEventListener('pointerenter', () => place(a));
    a.addEventListener('focus', () => place(a));
    a.addEventListener('blur', () => place(active));
  });
  list.addEventListener('pointerleave', () => place(active));
  addEventListener('resize', () => place(active));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => place(active));

  // Welcher Bereich ist gerade in der Bildschirmmitte?
  const targets = ['#start', '#kontakt', ...links.map((a) => a.getAttribute('href'))].map((id) => $(id)).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      active = links.find((a) => a.getAttribute('href') === `#${entry.target.id}`) || null;
      links.forEach((a) => a.classList.toggle('is-active', a === active));
      place(active);
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  targets.forEach((t) => io.observe(t));
}

function initMenu() {
  const burger = $('[data-burger]');
  const menu = $('[data-menu]');
  if (!burger || !menu) return;
  const setOpen = (open) => {
    menu.classList.toggle('is-open', open);
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  };
  burger.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
}


/* 5. Hero: Punkte-Gitter, Leuchten, Sticker-Parallax ----------------------- */
function initHero() {
  const hero = $('[data-hero]');
  const canvas = hero && $('.hero__canvas', hero);
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  const GAP = 38;        // Abstand zwischen den Punkten
  const RADIUS = 175;    // So weit wirkt die Maus
  let w = 0, h = 0, cols = 0, rows = 0, offX = 0, offY = 0;
  let colors = readColors();
  let running = false, raf = 0, frame = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, strength: 0, target: 0, nx: 0, ny: 0 };
  const parallax = { x: 0, y: 0 };
  const ripples = [];

  function readColors() {
    const style = getComputedStyle(root);
    return { base: parseColor(style.getPropertyValue('--text')), accent: parseColor(style.getPropertyValue('--accent')) };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = hero.clientWidth;
    h = hero.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / GAP) + 1;
    rows = Math.ceil(h / GAP) + 1;
    offX = (w - (cols - 1) * GAP) / 2;
    offY = (h - (rows - 1) * GAP) / 2;
    draw(performance.now());
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    while (ripples.length && t - ripples[0].t0 > 1700) ripples.shift();
    const { base, accent } = colors;
    const s = pointer.strength;

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const bx = offX + i * GAP;
        const by = offY + j * GAP;
        let x = bx, y = by, k = 0;   // k = Stärke des Effekts (0 bis 1)

        if (s > 0.01) {              // Maus schiebt Punkte weg und färbt sie ein
          const dx = bx - pointer.x, dy = by - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < RADIUS) {
            const f = 1 - d / RADIUS;
            k = f * f * s;
            const push = k * 28 / (d || 1);
            x += dx * push;
            y += dy * push;
          }
        }

        for (const rp of ripples) {  // Klick-Wellen
          const age = t - rp.t0;
          const dx = bx - rp.x, dy = by - rp.y;
          const d = Math.hypot(dx, dy);
          const delta = Math.abs(d - age * 0.85);
          if (delta < 100) {
            const f = (1 - delta / 100) * Math.max(0, 1 - age / 1700);
            const push = f * 24 / (d || 1);
            x += dx * push;
            y += dy * push;
            k = Math.max(k, f);
          }
        }

        const shimmer = 0.5 + 0.5 * Math.sin(t * 0.0012 + (i + j) * 0.55);
        const alpha = 0.2 + shimmer * 0.12 + k * 0.68;
        const c = mixColor(base, accent, Math.min(1, k * 1.7));
        ctx.fillStyle = `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.15 + k * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    pointer.strength = lerp(pointer.strength, pointer.target, 0.08);
    pointer.x = lerp(pointer.x, pointer.tx, 0.2);
    pointer.y = lerp(pointer.y, pointer.ty, 0.2);
    parallax.x = lerp(parallax.x, pointer.nx * pointer.target, 0.06);
    parallax.y = lerp(parallax.y, pointer.ny * pointer.target, 0.06);
    if (frame++ % 10 === 0) colors = readColors();   // damit Farbwechsel mitkommen

    draw(t);
    hero.style.setProperty('--gx', `${lerp(w * 0.72, pointer.x, pointer.strength).toFixed(1)}px`);
    hero.style.setProperty('--gy', `${lerp(h * 0.28, pointer.y, pointer.strength).toFixed(1)}px`);
    hero.style.setProperty('--px', parallax.x.toFixed(3));
    hero.style.setProperty('--py', parallax.y.toFixed(3));
  }

  const start = () => { if (!running) { running = true; raf = requestAnimationFrame(loop); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  new ResizeObserver(resize).observe(hero);
  window.addEventListener('themechange', () => { colors = readColors(); if (reduceMotion) draw(0); });
  if (reduceMotion) { resize(); return; }

  addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    pointer.tx = e.clientX - r.left;
    pointer.ty = e.clientY - r.top;
    pointer.nx = (e.clientX / innerWidth - 0.5) * 2;
    pointer.ny = (e.clientY / innerHeight - 0.5) * 2;
    if (inside && pointer.strength < 0.02) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
    pointer.target = inside ? 1 : 0;
  }, { passive: true });
  root.addEventListener('mouseleave', () => { pointer.target = 0; });

  hero.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button')) return;
    const r = hero.getBoundingClientRect();
    ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now() });
    if (ripples.length > 4) ripples.shift();
  });

  // Nur zeichnen, solange der Hero sichtbar ist (spart Akku)
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(hero);
}


/* 6. Laufband: schneller beim Scrollen, dreht sich beim Hochscrollen um ----- */
function initMarquee() {
  const track = $('.marquee__track');
  if (!track || reduceMotion || !track.getAnimations) return;
  const anim = track.getAnimations()[0];
  if (!anim) return;
  anim.currentTime = 1e8;        // weit weg vom Start, damit die Rückwärts-Fahrt nie stehen bleibt
  let dir = 1, boost = 0, lastY = scrollY, raf = 0;

  const tick = () => {
    const delta = scrollY - lastY;
    lastY = scrollY;
    if (Math.abs(delta) > 0.5) dir = delta > 0 ? 1 : -1;
    boost = lerp(boost, Math.min(Math.abs(delta), 80) / 14, 0.1);
    anim.playbackRate = dir * (1 + boost);
    raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (entry.isIntersecting) { lastY = scrollY; raf = requestAnimationFrame(tick); }
  }).observe(track.parentElement);
}


/* 7. Mauszeiger ----------------------------------------------------------- */
function initCursor() {
  const cursor = $('.cursor');
  if (!cursor || !finePointer || reduceMotion) return;
  const dot = $('.cursor__dot', cursor);
  const ring = $('.cursor__ring', cursor);
  const label = $('.cursor__label', cursor);
  root.classList.add('has-cursor');

  let x = -100, y = -100, rx = -100, ry = -100, raf = 0, first = true;

  // Wichtig: "translate" (nicht "transform") benutzen. Die CSS-Eigenschaft "scale" würde sonst
  // auch die Verschiebung mit vergrößern und den Ring an die falsche Stelle schieben.
  const tick = () => {
    rx = lerp(rx, x, 0.18);
    ry = lerp(ry, y, 0.18);
    ring.style.translate = `${rx}px ${ry}px`;
    raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(tick) : 0;
  };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    x = e.clientX;
    y = e.clientY;
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (first) { rx = x; ry = y; first = false; }
    cursor.classList.add('is-visible');
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });

  // Was liegt unter der Maus? Link, Textfeld oder etwas mit eigenem Text (data-cursor)?
  document.addEventListener('pointerover', (e) => {
    const target = e.target instanceof Element
      ? e.target.closest('[data-cursor], a, button, summary, label, input, textarea, select, [role="button"]')
      : null;
    const isField = !!target && target.matches('input, textarea, select');
    const holder = target && target.closest('[data-cursor]');
    const text = holder ? holder.dataset.cursor : '';
    cursor.classList.toggle('is-link', !!target && !isField && !text);
    cursor.classList.toggle('has-label', !!text);
    cursor.classList.toggle('is-hidden', isField);
    if (text) label.textContent = text;
  });

  addEventListener('pointerdown', () => cursor.classList.add('is-down'));
  addEventListener('pointerup', () => cursor.classList.remove('is-down'));
  root.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'));
}


/* 8. Hover-Effekte: magnetische Knöpfe, Leuchten, Kippen ------------------- */
function initMagnetic() {
  if (!finePointer || reduceMotion) return;
  $$('[data-magnetic]').forEach((el) => {
    const text = $('.btn__text', el);
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const mx = e.clientX - (r.left + r.width / 2);
      const my = e.clientY - (r.top + r.height / 2);
      el.style.translate = `${mx * 0.28}px ${my * 0.4}px`;
      if (text) text.style.translate = `${mx * 0.12}px ${my * 0.2}px`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.translate = '';
      if (text) text.style.translate = '';
    });
  });
}

function initSpotlight() {
  $$('[data-spotlight]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
}

function initTilt() {
  if (!finePointer || reduceMotion) return;
  $$('[data-tilt]').forEach((el) => {
    const max = parseFloat(el.dataset.tilt) || 6;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}


/* 9. Zahlen & Text-Lauflicht ---------------------------------------------- */
function initCounters() {
  const els = $$('[data-count]');
  if (!els.length) return;
  const format = new Intl.NumberFormat('de-DE');
  const finalText = (el) => format.format(parseFloat(el.dataset.count)) + (el.dataset.suffix || '');
  if (reduceMotion) { els.forEach((el) => { el.textContent = finalText(el); }); return; }

  els.forEach((el) => { el.textContent = `0${el.dataset.suffix || ''}`; });
  const run = (el) => {
    const to = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const t0 = performance.now();
    const step = (now) => {
      const p = clamp((now - t0) / 1800, 0, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = format.format(Math.round(to * eased)) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      run(entry.target);
      io.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

// Text, dessen Wörter beim Scrollen nacheinander hell werden
function initScrub() {
  const el = $('[data-scrub]');
  if (!el) return;
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'w';
    span.textContent = word;
    el.append(span);
    if (i < words.length - 1) el.append(' ');
  });
  const spans = $$('.w', el);
  if (reduceMotion) { spans.forEach((s) => s.classList.add('is-lit')); return; }

  let lit = -1;
  onScroll(() => {
    const r = el.getBoundingClientRect();
    const start = innerHeight * 0.85;
    const end = innerHeight * 0.4;
    const p = clamp((start - r.top) / (start - end + r.height), 0, 1);
    const count = Math.round(p * spans.length);
    if (count === lit) return;
    spans.forEach((s, i) => s.classList.toggle('is-lit', i < count));
    lit = count;
  });
}


/* 10. Projekte: schwebende Vorschau & Detail-Dialog ----------------------- */
function initWork() {
  const rows = $$('.work__row');
  const list = $('.work__list');
  const preview = $('.work__preview');
  const dialog = $('#project-modal');
  if (!rows.length || !dialog) return;

  /* Vorschau-Bild, das der Maus folgt */
  if (preview && list && finePointer && !reduceMotion) {
    const art = $('.work__preview-art', preview);
    const label = $('.work__preview-label', preview);
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;

    const tick = () => {
      x = lerp(x, tx, 0.14);
      y = lerp(y, ty, 0.14);
      const tilt = clamp((tx - x) * 0.06, -12, 12);
      preview.style.translate = `calc(${x}px - 50%) calc(${y}px - 50%)`;   // "translate" statt "transform", wegen "scale" im CSS
      preview.style.transform = `rotate(${tilt}deg)`;
      const moving = Math.abs(tx - x) + Math.abs(ty - y) > 0.3;
      raf = moving || preview.classList.contains('is-visible') ? requestAnimationFrame(tick) : 0;
    };

    // Zielpunkt der Vorschau: rechts neben der Maus, aber immer im Bild
    const aim = (e) => {
      const pw = preview.offsetWidth;
      const ph = preview.offsetHeight;
      tx = clamp(e.clientX + pw * 0.5 + 40, pw / 2 + 16, innerWidth - pw / 2 - 16);
      ty = clamp(e.clientY, ph / 2 + 16, innerHeight - ph / 2 - 16);
      if (!preview.classList.contains('is-visible')) { x = tx; y = ty; }   // beim Erscheinen nicht von weit her einfliegen
      if (!raf) raf = requestAnimationFrame(tick);
    };
    list.addEventListener('pointermove', aim);
    list.addEventListener('pointerleave', () => preview.classList.remove('is-visible'));

    rows.forEach((row) => row.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      aim(e);
      preview.style.setProperty('--c1', row.style.getPropertyValue('--c1'));
      preview.style.setProperty('--c2', row.style.getPropertyValue('--c2'));
      art.className = `work__preview-art art ${row.dataset.art || ''}`;
      label.textContent = row.dataset.title;
      preview.classList.add('is-visible');
    }));
  }

  /* Detail-Dialog */
  const fill = (selector, value) => { const el = $(selector, dialog); if (el) el.textContent = value || ''; };
  const open = (row) => {
    fill('[data-modal-title]', row.dataset.title);
    fill('[data-modal-year]', row.dataset.year);
    fill('[data-modal-text]', row.dataset.text);
    fill('[data-modal-role]', row.dataset.role);
    fill('[data-modal-result]', row.dataset.result);
    const art = $('[data-modal-art]', dialog);
    art.className = `modal__art art ${row.dataset.art || ''}`;
    art.style.setProperty('--c1', row.style.getPropertyValue('--c1'));
    art.style.setProperty('--c2', row.style.getPropertyValue('--c2'));
    if (preview) preview.classList.remove('is-visible');
    root.classList.add('modal-open');
    dialog.showModal();
  };
  const close = () => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    const finish = () => {
      dialog.close();
      dialog.classList.remove('is-closing');
      root.classList.remove('modal-open');
    };
    if (reduceMotion) { finish(); return; }
    dialog.classList.add('is-closing');
    setTimeout(finish, 260);
  };

  rows.forEach((row) => row.addEventListener('click', () => open(row)));
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });   // Esc-Taste
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) close();       // Klick daneben oder auf "Schließen"
  });
}


/* 11. Stimmen: Karussell zum Wischen und Ziehen --------------------------- */
function initVoices() {
  const track = $('.voices__track');
  const prev = $('[data-voices-prev]');
  const next = $('[data-voices-next]');
  const bar = $('.voices__bar');
  if (!track || !prev || !next) return;

  const step = () => {
    const card = track.firstElementChild;
    return card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || '0');
  };
  const behavior = reduceMotion ? 'auto' : 'smooth';
  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior }));

  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    const p = max > 0 ? track.scrollLeft / max : 1;
    if (bar) bar.style.setProperty('--p', (0.18 + p * 0.82).toFixed(3));
    prev.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft > max - 4;
  };
  track.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();

  // Mit der Maus ziehen
  let down = false, moved = false, startX = 0, startLeft = 0;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
    if (moved) track.scrollLeft = startLeft - dx;
  });
  addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    track.classList.remove('is-dragging');
  });
}


/* 12. Kontakt: E-Mail kopieren & Formular --------------------------------- */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { /* nicht möglich */ }
    area.remove();
    return ok;
  }
}

function initContact() {
  const copyButton = $('[data-copy]');
  if (copyButton) {
    copyButton.addEventListener('click', async () => {
      const ok = await copyText(copyButton.dataset.copy);
      toast(ok ? 'E-Mail-Adresse kopiert' : 'Kopieren hat nicht geklappt – bitte von Hand markieren');
    });
  }

  const form = $('[data-form]');
  if (!form) return;
  const success = $('.form__success');
  const submit = $('.form__submit', form);

  const rules = {
    name: (v) => v.trim().length >= 2 || 'Wie darf ich dich nennen?',
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Bitte gib eine gültige E-Mail-Adresse ein.',
    message: (v) => v.trim().length >= 10 || 'Erzähl mir ein bisschen mehr (mindestens 10 Zeichen).'
  };
  const check = (input) => {
    const result = rules[input.name](input.value);
    const error = $(`#e-${input.name}`);
    if (error) error.textContent = result === true ? '' : result;
    input.setAttribute('aria-invalid', String(result !== true));
    return result === true;
  };

  const inputs = $$('input, textarea', form);
  inputs.forEach((input) => {
    input.addEventListener('blur', () => { if (input.value) check(input); });
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') check(input); });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const valid = inputs.map(check);
    if (valid.includes(false)) { inputs[valid.indexOf(false)].focus(); return; }

    submit.disabled = true;
    $('.btn__text', submit).textContent = 'Wird gesendet …';
    // DEMO: Hier würde später die Nachricht an einen Server oder Mail-Dienst geschickt.
    setTimeout(() => {
      const first = form.elements.name.value.trim().split(/\s+/)[0];
      $('[data-sent-name]', success).textContent = first ? `, ${first}` : '';
      form.hidden = true;
      success.hidden = false;
    }, 1200);
  });
}


/* 13. Start --------------------------------------------------------------- */
// Jede Funktion läuft für sich: Geht eine kaputt, funktionieren die anderen weiter.
[
  initTheme, initAccent, initIntro, initRotator, initReveal, initClock,
  initHeader, initNav, initMenu, initHero, initMarquee, initCursor,
  initMagnetic, initSpotlight, initTilt, initCounters, initScrub,
  initWork, initVoices, initContact
].forEach((fn) => {
  try { fn(); } catch (error) { console.error(`[${fn.name}]`, error); }
});
