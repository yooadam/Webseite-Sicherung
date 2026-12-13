// Browser-Test: Prüft alle Seiten und die geöffneten Fenster mit axe-core auf Barrierefreiheit
// (WCAG 2.0, 2.1 und 2.2, Stufen A und AA, dazu bewährte Praxis). Es darf keinen Verstoß geben.
// Wichtig zu wissen: Ein Werkzeug findet nur einen Teil der Probleme. "Keine Verstöße" heißt nicht "perfekt für alle".
// Aufruf:  node browser-tests/barrierefreiheit.mjs
import fs from 'node:fs';
import { launch, check, finish, startServer, require } from './helfer.mjs';

const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const browser = await launch();
const BASE = await startServer();
let hints = 0;

async function run(label, path, { width = 1280, height = 900, mobile = false, setup } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: 'load' });
  await page.waitForTimeout(700);
  await page.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in')));   // Endzustand der Einblend-Effekte
  if (setup) await setup(page);
  await page.waitForTimeout(400);
  await page.evaluate(axeSource);
  const result = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
  hints += result.incomplete.length;
  const detail = result.violations.map((v) => `[${v.impact}] ${v.id} (${v.nodes.length}x): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`).join('; ');
  check(result.violations.length === 0, `${label}: ${result.passes.length} Regeln bestanden, ${result.violations.length} Verstöße`, detail);
  await ctx.close();
}

const examples = async (page) => { await page.locator('[data-nb-examples]').first().click(); await page.waitForTimeout(300); };

console.log('\n== Barrierefreiheit (axe-core) ==');
await run('Notizbuch DE, leer', '/notizbuch.html');
await run('Notizbuch DE, mit Beispielen', '/notizbuch.html', { setup: examples });
await run('Notizbuch DE, Fenster "Neuer Kontakt"', '/notizbuch.html', { setup: async (p) => { await p.locator('[data-nb-add]').first().click(); } });
await run('Notizbuch DE, Fenster "Nachricht"', '/notizbuch.html', { setup: async (p) => { await examples(p); await p.locator('[data-action="message"]').first().click(); } });
await run('Notizbuch DE, Fenster "Nachgefasst"', '/notizbuch.html', { setup: async (p) => { await examples(p); await p.locator('[data-action="done"]').first().click(); } });
await run('Notizbuch DE, Fenster "Alles löschen"', '/notizbuch.html', { setup: async (p) => { await p.locator('[data-nb-delete-all]').click(); } });
await run('Notizbuch EN, mit Beispielen', '/en/notizbuch.html', { setup: examples });
await run('Notizbuch DE, Handy (390 px)', '/notizbuch.html', { width: 390, height: 844, mobile: true, setup: examples });
await run('Startseite DE', '/');
await run('Startseite EN', '/en/');
await run('Startseite DE, Handy', '/', { width: 390, height: 844, mobile: true });
await run('Impressum', '/impressum.html');
await run('Datenschutz', '/datenschutz.html');
console.log(`\n  Hinweis: ${hints} Stellen kann das Werkzeug nicht selbst beurteilen (zum Beispiel Text über Bildern). Die wichtigen sind von Hand nachgerechnet.`);
await finish();
