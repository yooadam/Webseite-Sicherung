/* ==========================================================================
   Netzwerk-Notizbuch – notizbuch.js  (das Verhalten der Seite "Notizbuch")

   Inhalt:  1 Reine Hilfen (ohne Browser, einzeln testbar)
            2 Nachrichten aus Vorlagen bauen
            3 Speicher
            4 Oberfläche
            5 Start

   Wichtig für die Sicherheit:
   - Alles läuft im Browser. Es gibt keinen Server und keine Anfrage nach außen.
   - Texte werden nie als HTML eingesetzt, sondern immer nur als Text (textContent).
   - Jede geladene Datei und jeder gespeicherte Stand läuft durch sanitizeState():
     nur bekannte Felder, begrenzte Längen, geprüfte Datumswerte.
   ========================================================================== */
(function (root) {
  'use strict';

  const LIMITS = { contacts: 500, first: 60, last: 60, title: 30, place: 80, topic: 80, next: 120, notes: 600, me: 60, file: 1024 * 1024 };
  const TYPES = ['prof', 'company', 'student', 'founder', 'other'];
  const SALUTATIONS = ['n', 'f', 'm'];
  const TONES = ['formal', 'casual'];
  const LANGS = ['de', 'en', 'es', 'ar'];
  const STORAGE_KEY = 'adamjo.notizbuch.v1';
  const TYPE_TONE = { prof: 'formal', company: 'formal', student: 'casual', founder: 'casual', other: 'formal' };


  /* 1. Reine Hilfen ------------------------------------------------------- */
  let clock = () => new Date();                   // nur für Tests austauschbar
  const setClock = (fn) => { clock = fn; };

  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = clock(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

  // Ein Datum wie "2026-12-13": nur echte Tage, nur sinnvolle Jahre
  function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    if (y < 2000 || y > 2100) return false;
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }
  const dayNumber = (value) => { const [y, m, d] = value.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
  function addDays(value, n) {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + n));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }
  function formatDate(value, locale, style = 'long') {
    if (!isDate(value)) return '';
    const [y, m, d] = value.split('-').map(Number);
    const options = style === 'short' ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' };
    try { return new Intl.DateTimeFormat(locale, options).format(new Date(y, m - 1, d)); } catch (e) { return value; }
  }

  // Macht aus irgendetwas einen sicheren Text: nur Text, ohne Steuerzeichen, ohne Umschalter der Schreibrichtung, gekürzt
  function clean(value, max, multiline = false) {
    if (typeof value !== 'string') return '';
    let text = value.replace(/\r\n?/g, '\n').replace(/[\u202A-\u202E\u2066-\u2069]/g, '');
    text = multiline
      ? text.replace(/[\u0000-\u0009\u000B-\u001F\u007F\u2028\u2029]/g, '').trim()
      : text.replace(/[\u0000-\u001F\u007F\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(text).slice(0, max).join('');
  }

  function newId() {
    try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* weiter */ }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  // Ein einzelner Kontakt: nur bekannte Felder, alles geprüft. Unbrauchbares wird zu null.
  function sanitizeContact(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const contact = {
      id: typeof raw.id === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(raw.id) ? raw.id : newId(),
      first: clean(raw.first, LIMITS.first),
      last: clean(raw.last, LIMITS.last),
      title: clean(raw.title, LIMITS.title),
      salutation: SALUTATIONS.includes(raw.salutation) ? raw.salutation : 'n',
      type: TYPES.includes(raw.type) ? raw.type : 'other',
      place: clean(raw.place, LIMITS.place),
      met: isDate(raw.met) ? raw.met : today(),
      topic: clean(raw.topic, LIMITS.topic),
      next: clean(raw.next, LIMITS.next),
      notes: clean(raw.notes, LIMITS.notes, true),
      due: isDate(raw.due) ? raw.due : '',
      lang: LANGS.includes(raw.lang) ? raw.lang : 'de',
      tone: TONES.includes(raw.tone) ? raw.tone : 'formal',
      example: raw.example === true
    };
    return contact.first || contact.last ? contact : null;
  }

  // Ein ganzer Stand (aus dem Speicher oder aus einer Sicherungsdatei)
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.v !== 1 || !Array.isArray(raw.contacts)) return null;
    const result = { me: clean(raw.me, LIMITS.me), contacts: [], skipped: 0 };
    const items = raw.contacts.slice(0, LIMITS.contacts * 2);
    result.skipped += raw.contacts.length - items.length;
    const seen = new Set();
    for (const item of items) {
      if (result.contacts.length >= LIMITS.contacts) { result.skipped += 1; continue; }
      const contact = sanitizeContact(item);
      if (!contact) { result.skipped += 1; continue; }
      if (seen.has(contact.id)) contact.id = newId();
      seen.add(contact.id);
      result.contacts.push(contact);
    }
    return result;
  }

  const displayName = (c) => [c.title, c.first, c.last].filter(Boolean).join(' ');

  // Wie nah ist der Termin? days < 0: überfällig, 0: heute, > 0: in n Tagen
  function dueInfo(contact, todayValue) {
    if (!contact.due) return { group: 'none', days: null };
    const days = daysBetween(todayValue, contact.due);
    return { group: days <= 0 ? 'due' : 'soon', days };
  }

  function sortContacts(contacts, todayValue) {
    const rank = { due: 0, soon: 1, none: 2 };
    return [...contacts].sort((a, b) => {
      const ia = dueInfo(a, todayValue);
      const ib = dueInfo(b, todayValue);
      if (rank[ia.group] !== rank[ib.group]) return rank[ia.group] - rank[ib.group];
      if (ia.group !== 'none' && ia.days !== ib.days) return ia.days - ib.days;
      if (a.met !== b.met) return a.met < b.met ? 1 : -1;
      return displayName(a).localeCompare(displayName(b));
    });
  }

  function stats(contacts, todayValue) {
    let due = 0;
    let week = 0;
    for (const c of contacts) {
      const info = dueInfo(c, todayValue);
      if (info.group === 'due') due += 1;
      else if (info.group === 'soon' && info.days <= 7) week += 1;
    }
    return { due, week, all: contacts.length };
  }

  const fmt = (text, vars = {}) => String(text).replace(/\{(\w+)\}/g, (m, name) => (hasOwn(vars, name) ? String(vars[name]) : m));


  /* 2. Nachrichten aus Vorlagen bauen ------------------------------------- */
  const hasValue = (values, name) => hasOwn(values, name) && String(values[name]).trim() !== '';

  // {name} wird ersetzt. [[ … ]] steht nur, wenn alles darin Eingetragene ausgefüllt ist.
  // [[ A || B ]] nimmt die erste Möglichkeit, die vollständig ist.
  function fillTemplate(template, values) {
    let text = String(template).replace(/\[\[([\s\S]*?)\]\]/g, (match, inner) => {
      for (const option of inner.split('||')) {
        const names = [...option.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        if (names.every((name) => hasValue(values, name))) return option;
      }
      return '';
    });
    text = text.replace(/\{(\w+)\}/g, (match, name) => (hasOwn(values, name) ? String(values[name]) : ''));
    return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  }

  // Betreff und Text für einen Kontakt. pack = die Vorlagen einer Sprache.
  function buildMessage(pack, templateId, contact, options) {
    const { me = '', tone = 'formal', locale = 'de' } = options || {};
    const template = pack && pack.templates && hasOwn(pack.templates, templateId) ? pack.templates[templateId] : null;
    if (!template || !TONES.includes(tone)) return { subject: '', text: '' };

    const values = {
      first: contact.first,
      last: contact.last,
      title: contact.title,
      full: displayName(contact),
      place: contact.place,
      topic: contact.topic,
      next: contact.next,
      me,
      date: formatDate(contact.met, locale)
    };
    const formal = tone === 'formal';
    const greetingKey = formal ? (contact.last ? `formal_${contact.salutation}` : 'formal_n') : 'casual';
    values.greeting = fillTemplate(pack.greeting[greetingKey], formal ? values : { ...values, first: contact.first || contact.last });
    values.closing = fillTemplate(pack.closing[tone], values);
    return { subject: fillTemplate(template.subject, values), text: fillTemplate(template[tone], values) };
  }


  /* Für Tests (im Browser gibt es "module" nicht) */
  const api = {
    LIMITS, STORAGE_KEY, setClock, today, isDate, addDays, daysBetween, formatDate, clean, sanitizeContact, sanitizeState,
    displayName, dueInfo, sortContacts, stats, fmt, fillTemplate, buildMessage
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;


  /* 3. Speicher ----------------------------------------------------------- */
  function initNotebook() {
    const container = document.querySelector('[data-nb]');
    if (!container) return;

    const $ = (selector, scope = document) => scope.querySelector(selector);
    const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
    const readBlock = (id) => { try { return JSON.parse(document.getElementById(id).textContent); } catch (e) { return null; } };

    const TEXT = readBlock('js-texte') || {};
    const PACKS = readBlock('nb-vorlagen') || {};
    const uiLang = (document.documentElement.lang || 'de').slice(0, 2) === 'en' ? 'en' : 'de';
    const say = (key, vars) => fmt(TEXT[key] || '', vars);
    const plural = (key, n) => say(`${key}_${n === 1 ? 'one' : 'other'}`, { n });

    let persistent = true;
    let state = { me: '', contacts: [] };
    let lastDeleted = null;

    const notice = $('[data-nb-notice]');
    const showNotice = (text) => { notice.textContent = text; notice.hidden = false; };

    function loadState() {
      let raw = null;
      try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { persistent = false; showNotice(say('storageOff')); return { me: '', contacts: [] }; }
      if (raw === null) return { me: '', contacts: [] };
      try {
        const parsed = sanitizeState(JSON.parse(raw));
        if (parsed) return parsed;
      } catch (e) { /* kaputt, siehe unten */ }
      try { localStorage.setItem(`${STORAGE_KEY}.kaputt`, raw); } catch (e) { /* egal */ }
      showNotice(say('storageBroken'));
      return { me: '', contacts: [] };
    }

    function saveState() {
      if (!persistent) return false;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, me: state.me, contacts: state.contacts }));
        return true;
      } catch (error) {
        showNotice(error && error.name === 'QuotaExceededError' ? say('storageFull') : say('storageOff'));
        return false;
      }
    }


    /* 4. Oberfläche ------------------------------------------------------- */
    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    // Hinweis unten mit Rückgängig-Knopf
    const toastBox = $('[data-nb-toast]');
    let toastTimer;
    function hideToast() { toastBox.classList.remove('is-in'); }
    function toast(message, action, ms = 4500) {
      toastBox.replaceChildren(el('span', '', message));
      if (action) {
        const button = el('button', 'toast__action', action.label);
        button.type = 'button';
        button.addEventListener('click', () => { hideToast(); action.run(); });
        toastBox.append(button);
      }
      toastBox.classList.add('is-in');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(hideToast, ms);
    }

    const dialogs = {};
    $$('[data-nb-dialog]').forEach((dialog) => { dialogs[dialog.dataset.nbDialog] = dialog; });
    const openDialog = (dialog) => { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', ''); };
    const closeDialog = (dialog) => { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); };
    $$('[data-nb-dialog]').forEach((dialog) => {
      $$('[data-nb-close]', dialog).forEach((button) => button.addEventListener('click', () => closeDialog(dialog)));
      if (dialog.dataset.nbDialog === 'form') return;       // beim Formular geht nichts verloren, wenn man daneben klickt
      let downOnBackdrop = false;
      dialog.addEventListener('pointerdown', (event) => { downOnBackdrop = event.target === dialog; });
      dialog.addEventListener('click', (event) => { if (event.target === dialog && downOnBackdrop) closeDialog(dialog); });
    });

    const typeLabel = (value) => { const option = $(`#nb-type option[value="${value}"]`); return option ? option.textContent : ''; };

    // ---- Liste ----
    const listBox = $('[data-nb-list]');
    const emptyBox = $('[data-nb-empty]');

    function dueBadge(info) {
      if (info.group === 'none') return el('span', 'badge badge--muted', say('noDue'));
      if (info.days < 0) return el('span', 'badge badge--late', plural('late', -info.days));
      if (info.days === 0) return el('span', 'badge badge--due', say('dueToday'));
      return el('span', 'badge', plural('dueIn', info.days));
    }

    function buildCard(contact, info) {
      const name = displayName(contact);
      const card = el('article', `nb-card${info.group === 'due' ? ' is-due' : ''}`);
      card.dataset.id = contact.id;

      const main = el('div', 'nb-card__main');
      main.append(el('h3', 'nb-card__name', name));
      const meta = [typeLabel(contact.type), say('met', { date: formatDate(contact.met, uiLang, 'short') }), contact.place].filter(Boolean).join(' · ');
      main.append(el('p', 'nb-card__meta', meta));

      if (contact.topic || contact.next) {
        const rows = el('dl', 'nb-card__rows');
        if (contact.topic) { rows.append(el('dt', '', TEXT.cardTopic), el('dd', '', contact.topic)); }
        if (contact.next) { rows.append(el('dt', '', TEXT.cardNext), el('dd', '', contact.next)); }
        main.append(rows);
      }
      if (contact.notes) {
        const details = el('details', 'nb-card__notes');
        details.append(el('summary', '', TEXT.cardNotes), el('p', '', contact.notes));
        main.append(details);
      }

      const side = el('div', 'nb-card__side');
      side.append(dueBadge(info));
      if (contact.example) side.append(el('span', 'badge badge--example', TEXT.cardExample));

      const actions = el('div', 'nb-card__actions');
      const action = (key, label, className) => {
        const button = el('button', className, label);
        button.type = 'button';
        button.dataset.action = key;
        button.setAttribute('aria-label', `${label}: ${name}`);
        return button;
      };
      actions.append(
        action('message', TEXT.cardMessage, 'btn btn--primary btn--small'),
        action('done', TEXT.cardDone, 'btn btn--ghost btn--small'),
        action('edit', TEXT.cardEdit, 'link-btn'),
        action('delete', TEXT.cardDelete, 'link-btn link-btn--danger')
      );
      card.append(main, side, actions);
      return card;
    }

    function render() {
      const now = today();
      const sorted = sortContacts(state.contacts, now);
      const groups = { due: [], soon: [], none: [] };
      for (const contact of sorted) groups[dueInfo(contact, now).group].push(contact);

      const fragment = document.createDocumentFragment();
      for (const key of ['due', 'soon', 'none']) {
        if (!groups[key].length) continue;
        const section = el('section', 'nb__group');
        section.append(el('h2', 'nb__group-title', `${TEXT[`group_${key}`]} (${groups[key].length})`));
        const cards = el('div', 'nb__cards');
        for (const contact of groups[key]) cards.append(buildCard(contact, dueInfo(contact, now)));
        section.append(cards);
        fragment.append(section);
      }
      listBox.replaceChildren(fragment);

      const numbers = stats(state.contacts, now);
      $$('[data-nb-stat]').forEach((node) => { node.textContent = String(numbers[node.dataset.nbStat]); });
      const dueBox = $('[data-nb-stat-box="due"]');
      if (dueBox) dueBox.classList.toggle('is-due', numbers.due > 0);

      emptyBox.hidden = state.contacts.length > 0;
      const hasExamples = state.contacts.some((c) => c.example);
      $('[data-nb-examples-remove]').hidden = !hasExamples;
    }

    // ---- Formular (neuer Kontakt, bearbeiten) ----
    const formDialog = dialogs.form;
    const form = $('[data-nb-form]', formDialog);
    const formError = $('[data-nb-form-error]', formDialog);
    const field = (name) => form.elements.namedItem(name);
    let editingId = null;
    let toneTouched = false;

    function setError(text, fieldName) {
      formError.textContent = text;
      if (fieldName) { field(fieldName).setAttribute('aria-invalid', 'true'); field(fieldName).focus(); }
    }
    function clearErrors() {
      formError.textContent = '';
      $$('[aria-invalid]', form).forEach((node) => node.removeAttribute('aria-invalid'));
    }

    function pickLang(preferred) {
      const options = [...field('lang').options].map((o) => o.value);
      if (options.includes(preferred)) return preferred;
      return options.includes(uiLang) ? uiLang : options[0];
    }

    function openForm(contact) {
      editingId = contact ? contact.id : null;
      toneTouched = Boolean(contact);
      clearErrors();
      $('[data-nb-form-title]', formDialog).textContent = contact ? TEXT.formEditTitle : TEXT.formAddTitle;
      const now = today();
      const values = contact || { first: '', last: '', title: '', salutation: 'n', type: 'other', place: '', met: now, topic: '', next: '', notes: '', due: addDays(now, 2), lang: uiLang, tone: TYPE_TONE.other };
      for (const key of ['first', 'last', 'title', 'salutation', 'type', 'place', 'met', 'topic', 'next', 'notes', 'due', 'tone']) field(key).value = values[key];
      field('lang').value = pickLang(values.lang);
      openDialog(formDialog);
      field('first').focus();
    }

    field('type').addEventListener('change', () => { if (!toneTouched) field('tone').value = TYPE_TONE[field('type').value] || 'formal'; });
    field('tone').addEventListener('change', () => { toneTouched = true; });
    form.addEventListener('input', (event) => { if (event.target.hasAttribute('aria-invalid')) { event.target.removeAttribute('aria-invalid'); formError.textContent = ''; } });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      clearErrors();
      const draft = {};
      for (const key of ['first', 'last', 'title', 'salutation', 'type', 'place', 'met', 'topic', 'next', 'notes', 'due', 'lang', 'tone']) draft[key] = field(key).value;
      if (!clean(draft.first, LIMITS.first) && !clean(draft.last, LIMITS.last)) return setError(say('errName'), 'first');
      if (!isDate(draft.met)) return setError(say('errDate'), 'met');
      if (draft.due && !isDate(draft.due)) return setError(say('errDate'), 'due');

      const existing = editingId ? state.contacts.find((c) => c.id === editingId) : null;
      if (!existing && state.contacts.length >= LIMITS.contacts) return setError(say('limit', { n: LIMITS.contacts }));
      const contact = sanitizeContact({ ...draft, id: existing ? existing.id : undefined, example: false });
      if (!contact) return setError(say('errName'), 'first');

      if (existing) state.contacts[state.contacts.indexOf(existing)] = contact;
      else state.contacts.unshift(contact);
      saveState();
      render();
      closeDialog(formDialog);
      toast(say('saved'));
    });

    // ---- Nachricht vorbereiten ----
    const messageDialog = dialogs.message;
    const msg = (name) => $(`[data-nb-msg="${name}"]`, messageDialog);
    const msgStatus = $('[data-nb-msg-status]', messageDialog);
    let messageId = null;
    let messageDirty = false;

    function generate() {
      const contact = state.contacts.find((c) => c.id === messageId);
      const code = msg('lang').value;
      const pack = PACKS[code];
      if (!contact || !pack) return;
      const me = clean(msg('me').value, LIMITS.me) || `[${TEXT.meMissing}]`;
      const result = buildMessage(pack, msg('template').value, contact, { me, tone: msg('tone').value, locale: code });
      const direction = code === 'ar' ? 'rtl' : 'ltr';
      for (const name of ['subject', 'text']) { msg(name).setAttribute('lang', code); msg(name).setAttribute('dir', direction); }
      msg('subject').value = result.subject;
      msg('text').value = result.text;
      $('[data-nb-msg-draft]', messageDialog).hidden = !pack.draft;
      messageDirty = false;
      msgStatus.textContent = '';
    }

    function openMessage(contact) {
      messageId = contact.id;
      $('[data-nb-msg-for]', messageDialog).textContent = say('forContact', { name: displayName(contact) });
      msg('lang').value = [...msg('lang').options].some((o) => o.value === contact.lang) ? contact.lang : pickLang(uiLang);
      msg('tone').value = contact.tone;
      msg('me').value = state.me;
      generate();
      openDialog(messageDialog);
      msg('text').focus();
    }

    for (const name of ['template', 'lang', 'tone']) msg(name).addEventListener('change', generate);
    msg('me').addEventListener('input', () => {
      state.me = clean(msg('me').value, LIMITS.me);
      saveState();
      if (!messageDirty) generate();
    });
    msg('text').addEventListener('input', () => { messageDirty = true; });

    async function copy(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* weiter mit der alten Methode */ }
      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.append(helper);
        helper.select();
        const ok = document.execCommand('copy');
        helper.remove();
        return ok;
      } catch (e) { return false; }
    }
    $$('[data-nb-copy]', messageDialog).forEach((button) => button.addEventListener('click', async () => {
      const ok = await copy(msg(button.dataset.nbCopy).value);
      msgStatus.textContent = ok ? say('copied') : say('copyFailed');
    }));

    // ---- Nachgefasst: wann erinnern? ----
    const reminderDialog = dialogs.reminder;
    let reminderId = null;
    $$('[data-nb-remind]', reminderDialog).forEach((button) => button.addEventListener('click', () => {
      const contact = state.contacts.find((c) => c.id === reminderId);
      if (!contact) return;
      const days = Number(button.dataset.nbRemind);
      contact.due = days > 0 ? addDays(today(), days) : '';
      saveState();
      render();
      closeDialog(reminderDialog);
      toast(say('doneSaved'));
    }));

    // ---- Löschen mit Rückgängig ----
    function removeContact(id) {
      const index = state.contacts.findIndex((c) => c.id === id);
      if (index < 0) return;
      const [removed] = state.contacts.splice(index, 1);
      lastDeleted = { contact: removed, index };
      saveState();
      render();
      toast(say('deleted'), { label: say('undo'), run: undoDelete }, 8000);
    }
    function undoDelete() {
      if (!lastDeleted) return;
      state.contacts.splice(Math.min(lastDeleted.index, state.contacts.length), 0, lastDeleted.contact);
      lastDeleted = null;
      saveState();
      render();
    }

    listBox.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const id = button.closest('[data-id]').dataset.id;
      const contact = state.contacts.find((c) => c.id === id);
      if (!contact) return;
      const action = button.dataset.action;
      if (action === 'message') openMessage(contact);
      else if (action === 'done') { reminderId = id; openDialog(reminderDialog); }
      else if (action === 'edit') openForm(contact);
      else if (action === 'delete') removeContact(id);
    });
    $$('[data-nb-add]').forEach((button) => button.addEventListener('click', () => openForm(null)));

    // ---- Beispiele ----
    function examples() {
      const now = today();
      const de = uiLang === 'de';
      return [
        { first: 'Maria', last: 'Beispiel', title: 'Prof. Dr.', salutation: 'f', type: 'prof', place: de ? 'Sprechstunde' : 'Office hours', met: addDays(now, -2), topic: de ? 'Seminararbeit' : 'seminar paper', next: de ? 'Ich schicke die Gliederung' : 'I send the outline', due: addDays(now, 2), tone: 'formal' },
        { first: 'Jonas', last: 'Beispiel', type: 'company', salutation: 'm', place: de ? 'Karrieremesse' : 'Career fair', met: addDays(now, -9), topic: de ? 'Werkstudentenstelle' : 'working-student role', next: de ? 'Ich schicke meinen Lebenslauf' : 'I send my CV', due: addDays(now, -1), tone: 'formal' },
        { first: 'Lina', last: 'Beispiel', type: 'student', place: de ? 'Erstsemester-Treffen' : 'Welcome event', met: addDays(now, -4), topic: de ? 'Lerngruppe' : 'study group', next: '', due: '', tone: 'casual' }
      ].map((item) => sanitizeContact({ ...item, lang: uiLang, example: true }));
    }
    const loadExamples = () => {
      state.contacts.unshift(...examples().filter(Boolean));
      state.contacts = state.contacts.slice(0, LIMITS.contacts);
      saveState();
      render();
      toast(say('examplesLoaded'));
    };
    $$('[data-nb-examples]').forEach((button) => button.addEventListener('click', loadExamples));
    $('[data-nb-examples-remove]').addEventListener('click', () => {
      state.contacts = state.contacts.filter((c) => !c.example);
      saveState();
      render();
      toast(say('examplesRemoved'));
    });

    // ---- Sichern und Wiederherstellen ----
    $('[data-nb-backup]').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ v: 1, me: state.me, contacts: state.contacts }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `netzwerk-notizbuch-${today()}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(say('backupDone'));
    });

    const fileInput = $('[data-nb-file]');
    $('[data-nb-restore]').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      if (file.size > LIMITS.file) return toast(say('restoreBig'));
      let parsed = null;
      try { parsed = sanitizeState(JSON.parse(await file.text())); } catch (e) { parsed = null; }
      if (!parsed) return toast(say('restoreBad'));

      let added = 0;
      let skipped = parsed.skipped;
      for (const contact of parsed.contacts) {
        const index = state.contacts.findIndex((c) => c.id === contact.id);
        if (index >= 0) { state.contacts[index] = contact; added += 1; }
        else if (state.contacts.length < LIMITS.contacts) { state.contacts.push(contact); added += 1; }
        else skipped += 1;
      }
      if (!state.me && parsed.me) state.me = parsed.me;
      saveState();
      render();
      toast(say('restoreOk', { n: added }) + (skipped ? ` ${say('restoreSkipped', { n: skipped })}` : ''), null, 7000);
    });

    // ---- Alles löschen ----
    $('[data-nb-delete-all]').addEventListener('click', () => openDialog(dialogs.confirm));
    $('[data-nb-confirm-yes]').addEventListener('click', () => {
      state = { me: '', contacts: [] };
      lastDeleted = null;
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* egal */ }
      render();
      closeDialog(dialogs.confirm);
      toast(say('deletedAll'));
    });


    /* 5. Start ------------------------------------------------------------ */
    state = loadState();
    render();

    // Anderer Tab hat etwas geändert, oder ein neuer Tag hat begonnen
    addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) { state = loadState(); render(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  }

  try { initNotebook(); } catch (error) { console.error('[Notizbuch]', error); }
})(typeof self !== 'undefined' ? self : globalThis);
