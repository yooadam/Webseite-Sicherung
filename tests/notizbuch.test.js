// Tests für das Netzwerk-Notizbuch (die reinen Rechenteile, ohne Browser).
// Starten mit:  npm test

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const nb = require('../notizbuch.js');
const packs = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'texte', 'vorlagen.json'), 'utf8'));

nb.setClock(() => new Date(2026, 11, 13, 10, 0, 0));   // "heute" ist für alle Tests der 13.12.2026

const full = { first: 'Maria', last: 'Müller', title: 'Prof. Dr.', salutation: 'f', place: 'Sprechstunde', met: '2026-12-13', topic: 'Seminararbeit', next: 'Ich schicke die Gliederung' };
const minimal = { first: '', last: 'Müller', title: '', salutation: 'n', place: '', met: '2026-12-13', topic: '', next: '' };


/* Datum */
test('isDate akzeptiert nur echte Tage', () => {
  for (const ok of ['2026-12-13', '2028-02-29', '2000-01-01', '2100-12-31']) assert.equal(nb.isDate(ok), true, ok);
  for (const bad of ['2026-02-30', '2026-13-01', '2027-02-29', '1999-12-31', '2101-01-01', '2026-1-1', 'heute', '', null, undefined, 20261213, {}, []]) assert.equal(nb.isDate(bad), false, String(bad));
});

test('addDays und daysBetween rechnen über Monats-, Jahres- und Schaltjahrgrenzen', () => {
  assert.equal(nb.addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(nb.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(nb.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(nb.addDays('2026-12-13', -13), '2026-11-30');
  assert.equal(nb.daysBetween('2026-12-13', '2026-12-20'), 7);
  assert.equal(nb.daysBetween('2026-12-13', '2026-12-12'), -1);
  assert.equal(nb.today(), '2026-12-13');
});


/* Texte säubern */
test('clean entfernt Steuerzeichen, Schreibrichtungs-Tricks und kürzt sauber', () => {
  assert.equal(nb.clean('  a\u0000b\tc\nd  ', 50), 'a b c d');
  assert.equal(nb.clean('Maria\u202EMüller', 50), 'MariaMüller');
  assert.equal(nb.clean('x\u2066y\u2069', 50), 'xy');
  assert.equal(nb.clean('Zeile 1\r\nZeile 2\n\u0007Zeile 3', 50, true), 'Zeile 1\nZeile 2\nZeile 3');
  assert.equal(nb.clean('😀😀😀😀', 2), '😀😀', 'Emojis dürfen nicht zerschnitten werden');
  assert.equal(nb.clean(42, 10), '');
  assert.equal(nb.clean({ toString: () => 'x' }, 10), '');
  assert.equal(nb.clean(null, 10), '');
});


/* Kontakte prüfen */
test('sanitizeContact behält nur bekannte Felder und prüft jeden Wert', () => {
  const c = nb.sanitizeContact({
    id: 'abc12345', first: '  Maria ', last: 'Müller', title: 'Prof.', salutation: 'x', type: 'hacker', place: 'Mensa',
    met: '2026-02-30', topic: 'Thema', next: 'Plan', notes: 'a\nb', due: 'morgen', lang: 'xx', tone: 'yo',
    evil: '<script>', example: 'true', constructor: { prototype: { x: 1 } }
  });
  assert.deepEqual(Object.keys(c).sort(), ['due', 'example', 'first', 'id', 'lang', 'last', 'met', 'next', 'notes', 'place', 'salutation', 'title', 'tone', 'topic', 'type']);
  assert.equal(c.first, 'Maria');
  assert.equal(c.salutation, 'n');
  assert.equal(c.type, 'other');
  assert.equal(c.met, '2026-12-13', 'ungültiges Datum wird durch heute ersetzt');
  assert.equal(c.due, '');
  assert.equal(c.lang, 'de');
  assert.equal(c.tone, 'formal');
  assert.equal(c.example, false, 'nur echtes true zählt');
  assert.equal(c.notes, 'a\nb');
});

test('sanitizeContact verwirft Unbrauchbares', () => {
  for (const bad of [null, undefined, 'text', 5, [], {}, { first: '', last: '  ' }, { first: 7 }]) assert.equal(nb.sanitizeContact(bad), null, JSON.stringify(bad));
});

test('HTML in Namen bleibt Text (es wird nirgends als HTML eingesetzt) und wird nur gekürzt', () => {
  const c = nb.sanitizeContact({ first: '<img src=x onerror=alert(1)>', last: 'L' });
  assert.equal(c.first, '<img src=x onerror=alert(1)>');
  assert.equal(nb.sanitizeContact({ first: 'a'.repeat(500) }).first.length, nb.LIMITS.first);
});

test('ungültige IDs werden ersetzt, damit nichts Seltsames in Selektoren oder Schlüsseln landet', () => {
  for (const id of ['', 'a b', '"><x>', '__proto__'.repeat(20), 'x']) {
    const c = nb.sanitizeContact({ id, first: 'A' });
    assert.match(c.id, /^[A-Za-z0-9_-]{8,64}$/);
  }
});


/* Sicherungsdateien */
test('sanitizeState: falsche Form wird abgelehnt', () => {
  for (const bad of [null, [], 'x', 5, {}, { v: 2, contacts: [] }, { v: 1 }, { v: 1, contacts: 'x' }, { v: '1', contacts: [] }]) assert.equal(nb.sanitizeState(bad), null, JSON.stringify(bad));
});

test('sanitizeState: höchstens 500 Kontakte, Doppelte bekommen neue IDs, Ungültiges wird gezählt', () => {
  const many = Array.from({ length: 800 }, (_, i) => ({ first: `K${i}` }));
  const result = nb.sanitizeState({ v: 1, me: 'Ich', contacts: many });
  assert.equal(result.contacts.length, 500);
  assert.equal(result.skipped, 300);

  const dup = nb.sanitizeState({ v: 1, contacts: [{ id: 'gleiche-id-1', first: 'A' }, { id: 'gleiche-id-1', first: 'B' }, { first: '' }] });
  assert.equal(dup.contacts.length, 2);
  assert.notEqual(dup.contacts[0].id, dup.contacts[1].id);
  assert.equal(dup.skipped, 1);
});

test('sanitizeState: riesige Listen blockieren nichts', () => {
  const started = Date.now();
  const result = nb.sanitizeState({ v: 1, contacts: new Array(2_000_000).fill({ first: 'A' }) });
  assert.equal(result.contacts.length, 500);
  assert.ok(Date.now() - started < 1500, 'darf nicht lange dauern');
});

test('sanitizeState: Prototype-Pollution-Versuche bleiben wirkungslos', () => {
  const payload = JSON.parse('{"v":1,"me":"x","__proto__":{"polluted":"ja"},"contacts":[{"first":"A","__proto__":{"polluted":"ja"},"constructor":{"prototype":{"polluted2":"ja"}}}]}');
  const result = nb.sanitizeState(payload);
  assert.equal({}.polluted, undefined);
  assert.equal({}.polluted2, undefined);
  assert.equal(result.contacts[0].polluted, undefined);
  assert.equal(Object.getPrototypeOf(result.contacts[0]), Object.prototype);
});


/* Fälligkeiten */
test('dueInfo, sortContacts und stats', () => {
  const t = '2026-12-13';
  const a = nb.sanitizeContact({ first: 'Spät', due: '2026-12-10', met: '2026-12-01' });
  const b = nb.sanitizeContact({ first: 'Heute', due: '2026-12-13', met: '2026-12-02' });
  const c = nb.sanitizeContact({ first: 'Bald', due: '2026-12-16', met: '2026-12-03' });
  const d = nb.sanitizeContact({ first: 'Später', due: '2027-01-30', met: '2026-12-04' });
  const e = nb.sanitizeContact({ first: 'Ohne', due: '', met: '2026-12-05' });
  assert.deepEqual(nb.dueInfo(a, t), { group: 'due', days: -3 });
  assert.deepEqual(nb.dueInfo(b, t), { group: 'due', days: 0 });
  assert.deepEqual(nb.dueInfo(c, t), { group: 'soon', days: 3 });
  assert.deepEqual(nb.dueInfo(e, t), { group: 'none', days: null });
  assert.deepEqual(nb.sortContacts([e, d, c, b, a], t).map((x) => x.first), ['Spät', 'Heute', 'Bald', 'Später', 'Ohne']);
  assert.deepEqual(nb.stats([a, b, c, d, e], t), { due: 2, week: 1, all: 5 });
});


/* Vorlagen füllen */
test('fillTemplate: Platzhalter, optionale Gruppen und Alternativen', () => {
  assert.equal(nb.fillTemplate('Hallo {first}{last}', { first: 'A', last: 'B' }), 'Hallo AB');
  assert.equal(nb.fillTemplate('Danke[[ bei {place}]].', { place: 'Mensa' }), 'Danke bei Mensa.');
  assert.equal(nb.fillTemplate('Danke[[ bei {place}]].', { place: '  ' }), 'Danke.');
  assert.equal(nb.fillTemplate('Danke[[ bei {place}]].', {}), 'Danke.');
  assert.equal(nb.fillTemplate('Dear [[{title} {last}||Ms {last}]],', { title: 'Dr.', last: 'Lee' }), 'Dear Dr. Lee,');
  assert.equal(nb.fillTemplate('Dear [[{title} {last}||Ms {last}]],', { last: 'Lee' }), 'Dear Ms Lee,');
  assert.equal(nb.fillTemplate('Dear [[{title} {last}||Ms {last}]],', {}), 'Dear ,');
  assert.equal(nb.fillTemplate('{unbekannt}ok', {}), 'ok');
  assert.equal(nb.fillTemplate('{__proto__}{constructor}x', {}), 'x');
});

test('fillTemplate setzt eingesetzte Werte nie ein zweites Mal ein', () => {
  const out = nb.fillTemplate('Thema: {topic}. Gruß {me}', { topic: '{me} und [[{me}]]', me: 'Adam' });
  assert.equal(out, 'Thema: {me} und [[{me}]]. Gruß Adam');
});

test('fillTemplate räumt Leerzeilen und Leerzeichen auf', () => {
  assert.equal(nb.fillTemplate('a\n\n\n\n\nb   c  \nd', {}), 'a\n\nb c\nd');
});


/* Alle Vorlagen in allen Sprachen */
const LANGS = ['de', 'en', 'es', 'ar'];
const TEMPLATES = ['thanks', 'request', 'nudge', 'update'];

test('jede Vorlage in jeder Sprache und jedem Ton ergibt einen sauberen Text (vollständig und nur mit Name)', () => {
  for (const lang of LANGS) {
    for (const id of TEMPLATES) {
      for (const tone of ['formal', 'casual']) {
        for (const [label, contact] of [['vollständig', full], ['minimal', minimal]]) {
          const where = `${lang}/${id}/${tone}/${label}`;
          const m = nb.buildMessage(packs[lang], id, contact, { me: 'Adam', tone, locale: lang });
          assert.ok(m.text.length > 40, `Text zu kurz: ${where}`);
          assert.ok(m.subject.length > 5 && !m.subject.includes('\n'), `Betreff: ${where}`);
          for (const [part, value] of [['Text', m.text], ['Betreff', m.subject]]) {
            assert.ok(!/[{}]/.test(value), `${part} enthält übrig gebliebene Klammern: ${where}`);
            assert.ok(!/\[\[|\]\]|\|\|/.test(value), `${part} enthält Steuerzeichen der Vorlage: ${where}`);
            assert.ok(!/undefined|null|NaN/.test(value), `${part} enthält undefined/null: ${where}`);
            assert.ok(!/ {2}/.test(value), `${part} enthält doppelte Leerzeichen: ${where}`);
          }
          assert.ok(m.text.includes('Adam'), `Unterschrift fehlt: ${where}`);
        }
      }
    }
  }
});

test('Anreden stimmen in allen Sprachen', () => {
  const g = (lang, contact, tone = 'formal') => nb.buildMessage(packs[lang], 'thanks', contact, { me: 'Adam', tone, locale: lang }).text.split('\n')[0];
  assert.equal(g('de', full), 'Sehr geehrte Frau Prof. Dr. Müller,');
  assert.equal(g('de', { ...full, salutation: 'm' }), 'Sehr geehrter Herr Prof. Dr. Müller,');
  assert.equal(g('de', { ...full, salutation: 'n' }), 'Guten Tag Prof. Dr. Maria Müller,');
  assert.equal(g('de', { ...full, first: 'Lina', last: '', title: '' }), 'Guten Tag Lina,', 'ohne Nachname: neutral');
  assert.equal(g('de', { ...full, first: 'Lina' }, 'casual'), 'Hallo Lina,');
  assert.equal(g('de', { ...full, first: '' }, 'casual'), 'Hallo Müller,', 'ohne Vorname: Nachname');
  assert.equal(g('en', { ...full, title: '' }), 'Dear Ms Müller,');
  assert.equal(g('en', { ...full, salutation: 'm', title: 'Prof.' }), 'Dear Prof. Müller,');
  assert.equal(g('es', { ...full, title: '' }), 'Estimada señora Müller:');
  assert.equal(g('es', { ...full, salutation: 'm', title: 'profesor' }), 'Estimado profesor Müller:');
  assert.equal(g('ar', { ...full, salutation: 'm', title: '', last: 'الحسن' }), 'السيد الحسن المحترم،');
  assert.equal(g('ar', { ...full, title: '', last: 'الحسن' }), 'السيدة الحسن المحترمة،');
});

test('Datum steht in der Sprache der Nachricht', () => {
  const text = (lang) => nb.buildMessage(packs[lang], 'thanks', full, { me: 'A', tone: 'formal', locale: lang }).subject;
  assert.match(text('de'), /13\. Dezember 2026/);
  assert.match(text('en'), /December 13, 2026/);
  assert.match(text('es'), /13 de diciembre de 2026/);
  assert.match(text('ar'), /2026|٢٠٢٦/);
});

test('Stichwort steht in Anführungszeichen und Angaben fehlen nicht still', () => {
  const m = nb.buildMessage(packs.de, 'thanks', full, { me: 'Adam', tone: 'formal', locale: 'de' });
  assert.match(m.text, /zum Thema „Seminararbeit“/);
  assert.match(m.text, /\(Sprechstunde\)/);
  assert.match(m.text, /Wie besprochen: Ich schicke die Gliederung\./);
  const bare = nb.buildMessage(packs.de, 'thanks', minimal, { me: 'Adam', tone: 'formal', locale: 'de' });
  assert.ok(!/Thema|besprochen|\(/.test(bare.text.replace('Sehr geehrter', '')), 'ohne Angaben keine leeren Sätze');
});

test('Eingaben mit Platzhalter-Syntax werden nicht ausgeführt', () => {
  const evil = { ...full, topic: '{me}[[x]]', place: '{greeting}', next: '||{closing}' };
  const m = nb.buildMessage(packs.de, 'thanks', evil, { me: 'Adam', tone: 'formal', locale: 'de' });
  assert.ok(m.text.includes('„{me}[[x]]“'));
  assert.ok(m.text.includes('({greeting})'));
  assert.ok(m.text.includes('||{closing}'));
});

test('unbekannte Vorlage oder Ton ergibt leeren Text statt Fehler', () => {
  assert.deepEqual(nb.buildMessage(packs.de, 'gibtsnicht', full, { tone: 'formal' }), { subject: '', text: '' });
  assert.deepEqual(nb.buildMessage(packs.de, '__proto__', full, { tone: 'formal' }), { subject: '', text: '' });
  assert.deepEqual(nb.buildMessage(packs.de, 'thanks', full, { tone: 'wild' }), { subject: '', text: '' });
});
