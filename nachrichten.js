// Zeigt die Nachrichten aus dem Kontaktformular an (neueste zuerst).
//
//   npm run nachrichten

'use strict';

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'daten', 'nachrichten.jsonl');
const TOPICS = { hallo: 'Einfach hallo sagen', job: 'Praktikum, Job oder Werkstudent', projekt: 'Projekt oder Idee', austausch: 'Austausch und Tipps' };

if (!fs.existsSync(FILE)) {
  console.log('\n  Noch keine Nachrichten.\n');
  process.exit(0);
}

// Steuerzeichen entfernen, damit nichts Seltsames im Terminal passiert
const safe = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '');
const format = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' });

const entries = fs.readFileSync(FILE, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => { try { return JSON.parse(line); } catch (e) { return null; } })
  .filter(Boolean)
  .reverse();

console.log(`\n  ${entries.length} Nachricht${entries.length === 1 ? '' : 'en'}, neueste zuerst`);
for (const entry of entries) {
  console.log('\n  ' + '─'.repeat(64));
  console.log(`  ${format.format(new Date(entry.zeit))}  ·  ${TOPICS[entry.thema] || safe(entry.thema)}  ·  ${entry.sprache === 'en' ? 'Englisch' : 'Deutsch'}`);
  console.log(`  Von:  ${safe(entry.name)}  <${safe(entry.email)}>\n`);
  safe(entry.nachricht).split('\n').forEach((line) => console.log(`    ${line}`));
}
console.log('');
