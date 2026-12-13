// Browser-Test: Das Notizbuch wird wie von einem Menschen durchgespielt (Deutsch, Englisch, Handy, kaputter Speicher, bösartige Dateien).
// Aufruf:  node browser-tests/notizbuch.mjs
import fs from 'node:fs';
import { launch, check, finish, startServer, newPage as newPageRaw, todayIn, stored, stat, addContact as addContactRaw, tmp } from './helfer.mjs';

const browser = await launch();
const BASE = await startServer();
const newPage = (b, options) => newPageRaw(b, options);
const addContact = addContactRaw;

async function funktion() {
  console.log('\n== Funktionen (Deutsch) ==');
  const { ctx, page, logs } = await newPage(browser);
  await page.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const today = await todayIn(page);

  check(await page.locator('[data-nb-empty]').isVisible(), 'leerer Zustand wird gezeigt');
  check((await stat(page, 'all')) === '0', 'Zähler stehen auf 0');

  // Prüfungen beim Speichern
  await page.locator('[data-nb-add]').first().click();
  await page.locator('[data-nb-form] button[type=submit]').click();
  check((await page.locator('[data-nb-form-error]').innerText()).includes('Vor- oder Nachnamen'), 'ohne Namen: verständliche Fehlermeldung');
  check((await page.locator('#nb-first').getAttribute('aria-invalid')) === 'true', 'Fehlerfeld ist markiert (aria-invalid)');
  check(await page.evaluate(() => document.activeElement && document.activeElement.id === 'nb-first'), 'Fokus springt ins fehlerhafte Feld');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check(!(await page.locator('[data-nb-dialog="form"]').evaluate((d) => d.open)), 'Escape schließt das Fenster');
  check(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-nb-add')), 'Fokus kehrt zum Knopf zurück');

  // Kontakt anlegen
  await page.locator('[data-nb-add]').first().click();
  await page.fill('#nb-first', 'Lena'); await page.fill('#nb-last', 'Test'); await page.fill('#nb-title', 'Dr.');
  await page.selectOption('#nb-salutation', 'f');
  await page.selectOption('#nb-type', 'prof');
  check((await page.inputValue('#nb-tone')) === 'formal', 'Professor/in: Ton wird automatisch förmlich');
  await page.selectOption('#nb-type', 'student');
  check((await page.inputValue('#nb-tone')) === 'casual', 'Studierende: Ton wird automatisch locker');
  await page.selectOption('#nb-type', 'prof');
  await page.fill('#nb-place', 'Sprechstunde'); await page.fill('#nb-topic', 'Seminararbeit'); await page.fill('#nb-next', 'Gliederung schicken');
  await page.fill('#nb-notes', 'Zeile 1\nZeile 2');
  await page.fill('#nb-due', today);
  await page.locator('[data-nb-form] button[type=submit]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card__name').first().innerText()) === 'Dr. Lena Test', 'Karte zeigt "Dr. Lena Test"');
  check((await page.locator('.nb__group-title').first().innerText()).includes('Jetzt fällig (1)'), 'liegt in der Gruppe "Jetzt fällig"');
  check((await stat(page, 'due')) === '1' && (await stat(page, 'all')) === '1', 'Zähler stimmen');
  check(await page.locator('.toast.is-in').isVisible(), 'Hinweis "Gespeichert" erscheint');
  const s1 = await stored(page);
  check(s1 && s1.v === 1 && s1.contacts.length === 1 && s1.contacts[0].notes === 'Zeile 1\nZeile 2', 'im Browser-Speicher liegt genau der Kontakt');
  check(JSON.stringify(Object.keys(s1.contacts[0]).sort()) === JSON.stringify(['due', 'example', 'first', 'id', 'lang', 'last', 'met', 'next', 'notes', 'place', 'salutation', 'title', 'tone', 'topic', 'type']), 'nur bekannte Felder werden gespeichert');

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  check((await page.locator('.nb-card__name').count()) === 1, 'nach dem Neuladen ist der Kontakt noch da');

  // Nachricht
  await page.locator('[data-action="message"]').click();
  await page.waitForTimeout(300);
  const text = () => page.inputValue('#nb-msg-text');
  const subject = () => page.inputValue('#nb-msg-subject');
  check((await text()).startsWith('Sehr geehrte Frau Dr. Test,'), 'deutscher Entwurf mit richtiger Anrede');
  check((await text()).includes('zum Thema „Seminararbeit“') && (await text()).includes('(Sprechstunde)'), 'Stichwort und Ort stehen im Text');
  check((await text()).includes('[Dein Name]'), 'ohne Namen steht [Dein Name] als Erinnerung');
  await page.fill('#nb-msg-me', 'Adam');
  check((await text()).trimEnd().endsWith('Adam'), 'Name erscheint in der Unterschrift');
  check((await page.locator('#nb-msg-subject').getAttribute('readonly')) !== null, 'Betreff ist nur lesbar');
  await page.selectOption('#nb-msg-lang', 'es');
  check((await text()).startsWith('Estimada Dra. Test:') || (await text()).startsWith('Estimada Dr. Test:'), 'Spanisch: Anrede', (await text()).split('\n')[0]);
  check((await page.getAttribute('#nb-msg-text', 'dir')) === 'ltr', 'Spanisch: Schreibrichtung links nach rechts');
  check(await page.locator('[data-nb-msg-draft]').isVisible(), 'Spanisch: Hinweis "Entwurf, noch nicht geprüft"');
  await page.selectOption('#nb-msg-lang', 'ar');
  check((await page.getAttribute('#nb-msg-text', 'dir')) === 'rtl' && (await page.getAttribute('#nb-msg-subject', 'dir')) === 'rtl', 'Arabisch: Schreibrichtung rechts nach links');
  check(/السيدة/.test(await text()), 'Arabisch: Anrede');
  await page.selectOption('#nb-msg-lang', 'en');
  check((await text()).startsWith('Dear Dr. Test,'), 'Englisch: Anrede');
  check(!(await page.locator('[data-nb-msg-draft]').isVisible()), 'Englisch: kein Entwurfs-Hinweis');
  await page.selectOption('#nb-msg-tone', 'casual');
  check((await text()).startsWith('Hi Lena,'), 'lockerer Ton: Hi Lena');
  await page.selectOption('#nb-msg-template', 'request');
  check((await subject()).startsWith('Request:'), 'anderer Anlass: Betreff wechselt');
  await page.selectOption('#nb-msg-lang', 'de');
  await page.selectOption('#nb-msg-tone', 'formal');
  await page.selectOption('#nb-msg-template', 'thanks');
  // Eigene Änderungen am Text bleiben, wenn nur der Name geändert wird
  await page.fill('#nb-msg-text', 'MEIN EIGENER TEXT');
  await page.fill('#nb-msg-me', 'Adam J.');
  check((await text()) === 'MEIN EIGENER TEXT', 'eigene Änderungen werden nicht überschrieben');
  await page.selectOption('#nb-msg-template', 'nudge');
  check((await text()) !== 'MEIN EIGENER TEXT', 'neue Auswahl erzeugt den Text neu');
  await page.click('[data-nb-copy="text"]');
  await page.waitForTimeout(300);
  check((await page.evaluate(() => navigator.clipboard.readText())) === (await text()), 'Kopieren legt den Text in die Zwischenablage');
  check((await page.locator('[data-nb-msg-status]').innerText()).includes('Kopiert'), 'Rückmeldung "Kopiert."');
  await page.click('[data-nb-copy="subject"]');
  await page.waitForTimeout(200);
  check((await page.evaluate(() => navigator.clipboard.readText())) === (await subject()), 'Betreff kopieren');
  await page.locator('[data-nb-dialog="message"] [data-nb-close]').last().click();
  await page.waitForTimeout(200);
  check((await stored(page)).me === 'Adam J.', 'der Name für die Unterschrift wird gemerkt');

  // Bearbeiten
  await page.locator('[data-action="edit"]').click();
  await page.waitForTimeout(250);
  check((await page.inputValue('#nb-topic')) === 'Seminararbeit' && (await page.inputValue('#nb-first')) === 'Lena', 'Bearbeiten füllt das Formular');
  await page.fill('#nb-topic', 'Bachelorarbeit');
  await page.locator('[data-nb-form] button[type=submit]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card__rows dd').first().innerText()) === 'Bachelorarbeit', 'Änderung ist in der Karte sichtbar');
  check((await page.locator('.nb-card').count()) === 1, 'Bearbeiten legt keinen zweiten Kontakt an');

  // Nachgefasst
  await page.locator('[data-action="done"]').click();
  await page.waitForTimeout(250);
  await page.locator('[data-nb-remind="7"]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card .badge').first().innerText()).includes('in 7 Tagen fällig'), '"In 1 Woche": Karte zeigt "in 7 Tagen fällig"');
  check((await page.locator('.nb__group-title').first().innerText()).includes('Demnächst'), 'Kontakt wandert in "Demnächst"');
  check((await stat(page, 'due')) === '0' && (await stat(page, 'week')) === '1', 'Zähler passen sich an');
  await page.locator('[data-action="done"]').click();
  await page.waitForTimeout(250);
  await page.locator('[data-nb-remind="0"]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb__group-title').first().innerText()).includes('Ohne Termin'), '"Nicht mehr": Kontakt liegt in "Ohne Termin"');

  // Löschen mit Rückgängig
  await page.locator('[data-action="delete"]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card').count()) === 0 && (await stored(page)).contacts.length === 0, 'Löschen entfernt Karte und Speicher');
  check(await page.locator('.toast__action').isVisible(), 'Hinweis mit "Rückgängig"');
  await page.locator('.toast__action').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card').count()) === 1 && (await stored(page)).contacts.length === 1, '"Rückgängig" holt den Kontakt zurück');

  // Beispiele
  await page.locator('[data-nb-examples-remove]').isHidden();
  await page.locator('[data-nb-delete-all]').click();
  await page.locator('[data-nb-confirm-yes]').click();
  await page.waitForTimeout(300);
  check((await stored(page)) === null, '"Alles löschen" entfernt den Speicher ganz');
  check(await page.locator('[data-nb-empty]').isVisible(), 'danach wieder der leere Zustand');
  await page.locator('[data-nb-examples]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card').count()) === 3 && (await page.locator('.badge--example').count()) === 3, 'Beispiele: 3 Karten, alle als "Beispiel" markiert');
  check(await page.locator('[data-nb-examples-remove]').isVisible(), '"Beispiele entfernen" erscheint');
  const names = await page.locator('.nb-card__name').allInnerTexts();
  check(names.every((n) => n.includes('Beispiel')), 'Beispiel-Namen enthalten "Beispiel"', names.join(', '));
  check((await stat(page, 'due')) === '1' && (await stat(page, 'week')) === '1' && (await stat(page, 'all')) === '3', 'Beispiele: 1 überfällig, 1 in 2 Tagen, 3 insgesamt', `${await stat(page, 'due')}/${await stat(page, 'week')}/${await stat(page, 'all')}`);
  await page.locator('[data-nb-examples-remove]').click();
  await page.waitForTimeout(300);
  check((await page.locator('.nb-card').count()) === 0, 'Beispiele lassen sich wieder entfernen');

  // Sichern und Wiederherstellen
  await addContact(page, { first: 'Sicher', last: 'Ung', type: 'company', topic: 'Test', due: '' });
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-nb-backup]').click()]);
  const backupFile = tmp('backup.json');
  await download.saveAs(backupFile);
  const backup = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  check(/^netzwerk-notizbuch-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), 'Sicherung hat sinnvollen Dateinamen', download.suggestedFilename());
  check(backup.v === 1 && backup.contacts.length === 1 && backup.contacts[0].first === 'Sicher', 'Sicherung enthält den Kontakt');
  await page.locator('[data-nb-delete-all]').click();
  await page.locator('[data-nb-confirm-yes]').click();
  await page.waitForTimeout(250);
  await page.setInputFiles('[data-nb-file]', backupFile);
  await page.waitForTimeout(400);
  check((await page.locator('.nb-card__name').first().innerText()) === 'Sicher Ung', 'Wiederherstellen bringt den Kontakt zurück');
  check((await page.locator('.toast').innerText()).includes('Wiederhergestellt: 1'), 'Rückmeldung nennt die Anzahl');
  await page.setInputFiles('[data-nb-file]', backupFile);
  await page.waitForTimeout(400);
  check((await page.locator('.nb-card').count()) === 1, 'nochmaliges Wiederherstellen erzeugt keine Doppelten');

  // Bösartige und kaputte Dateien
  await page.evaluate(() => { window.__pwned = 0; });
  const evil = {
    v: 1, me: '<img src=x onerror="window.__pwned=1">',
    contacts: [
      { id: '"><img src=x onerror=window.__pwned=2>', first: '<img src=x onerror=window.__pwned=3>', last: '<script>window.__pwned=4<\/script>', title: 'javascript:alert(1)', topic: '"><svg onload=window.__pwned=5>', type: '__proto__', salutation: 'constructor', met: 'morgen', due: '9999-99-99', lang: '<b>', tone: 'x', example: 'true' },
      { first: 'Zwei', extra: 'wird ignoriert' }
    ]
  };
  const evilText = JSON.stringify(evil).replace('"v":1,', '"v":1,"__proto__":{"polluted":"ja"},');
  fs.writeFileSync(tmp('boese.json'), evilText);
  await page.setInputFiles('[data-nb-file]', tmp('boese.json'));
  await page.waitForTimeout(500);
  check((await page.evaluate(() => window.__pwned)) === 0, 'bösartige Datei führt keinen Code aus');
  check((await page.evaluate(() => ({}).polluted)) === undefined, 'keine Prototype-Pollution im Browser');
  check((await page.locator('.nb-card img, .nb-card svg, .nb-card script').count()) === 0, 'in den Karten gibt es keine eingeschleusten Elemente');
  check((await page.locator('.nb-card__name').allInnerTexts()).some((t) => t.includes('<img src=x')), 'der Text erscheint nur als Text');
  const afterEvil = await stored(page);
  check(afterEvil.contacts.every((c) => /^[A-Za-z0-9_-]{8,64}$/.test(c.id) && ['prof', 'company', 'student', 'founder', 'other'].includes(c.type) && c.met.match(/^\d{4}-\d{2}-\d{2}$/)), 'gespeichert sind nur geprüfte Werte');
  check(afterEvil.contacts.every((c) => c.example === false), '"example":"true" als Text zählt nicht');

  fs.writeFileSync(tmp('kaputt.json'), '{"v":1,"contacts":[');
  await page.setInputFiles('[data-nb-file]', tmp('kaputt.json'));
  await page.waitForTimeout(400);
  check((await page.locator('.toast').innerText()).includes('keine gültige Sicherung'), 'kaputte Datei: verständliche Meldung');
  fs.writeFileSync(tmp('falsch.json'), JSON.stringify({ hallo: 'welt' }));
  await page.setInputFiles('[data-nb-file]', tmp('falsch.json'));
  await page.waitForTimeout(400);
  check((await page.locator('.toast').innerText()).includes('keine gültige Sicherung'), 'falsche Struktur: abgelehnt');
  fs.writeFileSync(tmp('gross.json'), JSON.stringify({ v: 1, contacts: [], pad: 'x'.repeat(1_300_000) }));
  await page.setInputFiles('[data-nb-file]', tmp('gross.json'));
  await page.waitForTimeout(400);
  check((await page.locator('.toast').innerText()).includes('zu groß'), 'zu große Datei (über 1 MB): abgelehnt');

  // Eingaben mit Code im Formular
  await page.evaluate(() => { window.__pwned = 0; });
  await page.locator('[data-nb-delete-all]').click();
  await page.locator('[data-nb-confirm-yes]').click();
  await addContact(page, { first: '<img src=x onerror=window.__pwned=1>', last: '<script>window.__pwned=2<\/script>', topic: '"><svg onload=window.__pwned=3>', place: '{me}[[x]]', due: today });
  await page.locator('[data-action="message"]').click();
  await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__pwned)) === 0, 'Eingaben im Formular führen keinen Code aus');
  check((await text()).includes('<img src=x onerror=window.__pwned=1>') || (await text()).includes('<script>'), 'Entwurf zeigt die Eingabe als Text');
  check((await text()).includes('({me}[[x]])'), 'Platzhalter-Schreibweise in Eingaben bleibt Text');
  await page.keyboard.press('Escape');

  // Mehrere Tabs
  const page2 = await ctx.newPage(browser);
  await page2.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await page2.waitForTimeout(300);
  const before = await page2.locator('.nb-card').count();
  await addContact(page, { first: 'Zweiter', last: 'Tab', due: '' });
  await page2.waitForTimeout(500);
  check((await page2.locator('.nb-card').count()) === before + 1, 'ein zweiter Tab sieht die Änderung sofort');
  await page2.close();

  check(logs.length === 0, 'keine Fehler oder Warnungen in der Browser-Konsole', logs.join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------------------- */
async function randomOrte() {
  console.log('\n== Speicher kaputt oder gesperrt ==');
  // 1) setItem schlägt fehl (Speicher voll)
  let { ctx, page, logs } = await newPage(browser, { init: () => { const original = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('adamjo.')) throw new DOMException('voll', 'QuotaExceededError'); return original.call(this, k, v); }; } });
  await page.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await addContact(page, { first: 'Im', last: 'Speicher', due: '' });
  check((await page.locator('.nb-card').count()) === 1, 'Speicher voll: Eintrag bleibt trotzdem sichtbar');
  check(await page.locator('[data-nb-notice]').isVisible() && (await page.locator('[data-nb-notice]').innerText()).includes('Speicher'), 'Speicher voll: verständlicher Hinweis');
  await ctx.close();

  // 2) localStorage ist ganz gesperrt
  ({ ctx, page, logs } = await newPage(browser, { init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('gesperrt', 'SecurityError'); } }); } }));
  await page.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  check(await page.locator('[data-nb-notice]').isVisible(), 'Speicher gesperrt: Hinweis erscheint, Seite stürzt nicht ab');
  await addContact(page, { first: 'Nur', last: 'Kurz', due: '' });
  check((await page.locator('.nb-card').count()) === 1, 'Speicher gesperrt: Notizbuch funktioniert im Arbeitsspeicher');
  check(!logs.some((l) => l.startsWith('SEITENFEHLER')), 'Speicher gesperrt: kein Programmfehler', logs.join(' | '));
  await ctx.close();

  // 3) Gespeicherte Daten sind beschädigt
  ({ ctx, page, logs } = await newPage(browser, { init: () => { if (!sessionStorage.getItem('seed')) { localStorage.setItem('adamjo.notizbuch.v1', '{kaputt'); sessionStorage.setItem('seed', '1'); } } }));
  await page.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  check(await page.locator('[data-nb-notice]').isVisible() && (await page.locator('[data-nb-notice]').innerText()).includes('beschädigt'), 'beschädigte Daten: Hinweis, Notizbuch startet leer');
  check((await page.evaluate(() => localStorage.getItem('adamjo.notizbuch.v1.kaputt'))) === '{kaputt', 'beschädigte Daten: Kopie wurde aufgehoben');
  await ctx.close();
}

/* ------------------------------------------------------------------------- */
async function englisch() {
  console.log('\n== Englische Seite und Handy ==');
  const { ctx, page, logs } = await newPage(browser);
  await page.goto(`${BASE}/en/notizbuch.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  check((await page.locator('h1').innerText()) === 'Network notebook', 'Englische Überschrift');
  await addContact(page, { first: 'Sam', last: 'Lee', type: 'company', title: 'Dr.', salutation: 'm', topic: 'internship', due: await todayIn(page) });
  check((await page.locator('.nb__group-title').first().innerText()).includes('Due now (1)'), 'Englisch: Gruppe "Due now"');
  check((await page.locator('.nb-card .badge').first().innerText()) === 'due today', 'Englisch: "due today"');
  await page.locator('[data-action="message"]').click();
  await page.waitForTimeout(300);
  const t = await page.inputValue('#nb-msg-text');
  check(t.startsWith('Dear Dr. Lee,') && t.includes('[Your name]'), 'Englisch: Entwurf und Namens-Erinnerung', t.split('\n')[0]);
  await page.keyboard.press('Escape');
  await page.locator('[data-nb-examples-remove]').isHidden();
  check(logs.length === 0, 'EN: keine Fehler in der Konsole', logs.join(' | '));
  await ctx.close();

  const m = await newPage(browser, { context: { viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true } });
  await m.page.goto(`${BASE}/notizbuch.html`, { waitUntil: 'load' });
  await m.page.locator('[data-nb-examples]').click();
  await m.page.waitForTimeout(400);
  const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(overflow <= 0, 'Handy: kein seitliches Überlaufen', `Überlauf ${overflow}px`);
  await m.page.locator('[data-action="message"]').first().click();
  await m.page.waitForTimeout(300);
  const dialogBox = await m.page.locator('[data-nb-dialog="message"]').boundingBox();
  check(dialogBox.x >= 0 && dialogBox.x + dialogBox.width <= 375, 'Handy: Nachrichten-Fenster passt in die Breite');
  await m.page.keyboard.press('Escape');
  await m.page.locator('[data-nb-add]').first().click();
  await m.page.waitForTimeout(300);
  const formBox = await m.page.locator('[data-nb-dialog="form"]').boundingBox();
  check(formBox.x >= 0 && formBox.x + formBox.width <= 375, 'Handy: Formular passt in die Breite');
  check(m.logs.length === 0, 'Handy: keine Fehler in der Konsole', m.logs.join(' | '));
  await m.ctx.close();
}

/* ------------------------------------------------------------------------- */

await funktion();
await randomOrte();
await englisch();
await finish();
