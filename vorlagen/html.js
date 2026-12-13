// Kleiner, sicherer Baukasten, um HTML zusammenzusetzen.
//
// Die wichtigste Regel: Alles, was in ${...} steht, wird automatisch entschärft
// (aus < wird &lt; usw.). Dadurch kann kein Text aus einer Sprachdatei jemals
// HTML oder Skripte in die Seite einschmuggeln.
// Nur Dinge, die ich selbst mit html`...` oder raw(...) baue, bleiben unverändert.
//
// Wichtig beim Schreiben von Vorlagen: Attribute immer in "doppelten" Anführungszeichen setzen.

'use strict';

class Raw {
  constructor(text) { this.text = text; }
}

const raw = (text) => new Raw(String(text));

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function render(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (value instanceof Raw) return value.text;
  if (Array.isArray(value)) return value.map(render).join('');
  return escapeHtml(value);
}

function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i += 1) out += render(values[i]) + strings[i + 1];
  return new Raw(out);
}

// Daten für das Skript der Seite: <script type="application/json">.
// "<", ">" und "&" werden maskiert, damit nichts den Block vorzeitig beenden kann.
function jsonBlock(id, data) {
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return raw(`<script type="application/json" id="${escapeHtml(id)}">${json}</script>`);
}

module.exports = { html, raw, escapeHtml, jsonBlock, Raw };
