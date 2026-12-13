# Adam J. O. – persönliche Webseite mit Netzwerk-Notizbuch

Persönliche Webseite auf Deutsch und Englisch, mit Kontaktformular und dem **Netzwerk-Notizbuch**:
ein Werkzeug für nach jedem Gespräch (wer, wo, worüber, wann nachfassen) mit Nachrichten-Vorlagen in mehreren Sprachen.
Es läuft komplett im Browser, ohne Konto und ohne Server.

Dieses Repository ist die **Sicherung** und ist privat. Hier liegt alles, um später weiterzuarbeiten.
Auch die alten Versionen sind da, zum Beispiel der dunkle Neon-Look: auf GitHub **Commits** öffnen,
den Eintrag wählen und auf `<>` klicken. Dann siehst du die Dateien von damals.

## Auf dem eigenen Rechner ansehen

1. **Code holen.** Entweder einfach: auf GitHub `<> Code`, dann `Download ZIP`, dann entpacken.
   Oder mit Verlauf: in VS Code `Cmd + Shift + P`, dann „Git: Clone“ und `yooadam/Webseite-Sicherung` wählen.
   Fragt der Mac nach „Entwicklerwerkzeugen“, auf Installieren klicken.
2. **Node.js installieren** (einmalig): die LTS-Version von https://nodejs.org laden.
3. **Starten:** im Projektordner ein Terminal öffnen und `npm start` tippen.
4. **Öffnen:** http://localhost:8000 im Browser. Beenden mit `Strg + C`.

Zum schnellen Reinschauen ohne Node.js reicht oft ein Doppelklick auf `index.html`.
Der Sprachwechsel und das Notizbuch gehen dann auch. Das Kontaktformular geht nur mit dem Server.
In Chrome getestet. Bei Safari kann das Notizbuch bei lokalen Dateien nichts dauerhaft speichern, nimm dort `npm start`.

## Texte, Sprachen und Einstellungen ändern

Die Seiten werden aus Bausteinen **automatisch zusammengesetzt**. Deshalb ändert man sie nicht direkt in den `.html`-Dateien
(dort steht oben „AUTOMATISCH ERZEUGT“). Stattdessen:

| Was du ändern willst | Wo |
|---|---|
| Ein Text auf der Seite | `texte/de.json` (Deutsch) oder `texte/en.json` (Englisch) |
| LinkedIn-Link, Foto, Standort, Name für Impressum | `einstellungen.json` |
| Nachrichten-Vorlagen des Notizbuchs | `texte/vorlagen.json` |
| Aufbau einer Seite | `vorlagen/` |

Bei `npm start` setzt der Server die Seiten nach jeder Änderung selbst neu zusammen und lädt den Browser neu.
Ohne Server geht es mit `npm run seiten`. Macht ein Komma oder ein Anführungszeichen in einer Textdatei Ärger,
sagt dir der Server die Zeile und zeigt solange den letzten funktionierenden Stand.

**Wichtig:** In Texten keine geraden Anführungszeichen `"` schreiben, nimm „so“. Kein HTML in Texte schreiben, es würde als Text erscheinen.

**Neue Sprache:** `texte/en.json` kopieren (zum Beispiel nach `texte/es.json`), alles übersetzen, dann in `einstellungen.json`
bei `sprachen` den Wert erst auf `true` setzen, wenn du **jede Zeile geprüft** hast. Bis dahin siehst du die Sprache nur beim Arbeiten
(mit gelbem „Entwurf“-Balken), Besucher nie. Dasselbe gilt für die Spanisch- und Arabisch-Vorlagen des Notizbuchs: `vorlagen_sprachen`.

## Befehle

| Befehl | Was passiert |
|---|---|
| `npm start` | Seite lokal ansehen (Port 8000), mit automatischem Neuladen |
| `npm test` | Die automatischen Tests laufen lassen (siehe unten) |
| `npm run test:browser` | Die Tests im echten Browser (siehe unten) |
| `npm run seiten` | Seiten neu zusammensetzen und Texte auf Vollständigkeit prüfen |
| `npm run nachrichten` | Nachrichten aus dem Kontaktformular lesen |
| `npm run einrichten` | Schlüssel für ngrok und GitHub eintragen (landen in der geheimen `.env`) |
| `npm run veroeffentlichen` | Seite zu GitHub Pages hochladen |
| `npm install`, dann `npm run online` | Formular für Besucher erreichbar machen (ngrok) |

## Was ist wo?

| Datei oder Ordner | Inhalt |
|---|---|
| `index.html`, `notizbuch.html`, `en/` | Die erzeugten Seiten (nicht von Hand ändern) |
| `texte/` | Alle Texte, eine Datei pro Sprache, dazu `vorlagen.json` mit den Nachrichten-Vorlagen |
| `vorlagen/` | Die Bausteine, aus denen die Seiten zusammengesetzt werden |
| `einstellungen.json` | Name, LinkedIn, Foto, Standort, Impressum, welche Sprachen veröffentlicht sind |
| `seiten.js`, `oeffentlich.js` | Der Zusammensetzer und die Liste, was Besucher sehen dürfen (gemeinsam für Server und Bau) |
| `notizbuch.js` | Das Notizbuch (läuft im Browser) |
| `style.css`, `script.js`, `boot.js` | Aussehen und Verhalten der Seiten |
| `schriften/`, `bilder/` | Schriftarten und Bilder |
| `server.js` | Der kleine Server für Seite und Formular |
| `bauen.js`, `veroeffentlichen.js` | Baut die Seite für GitHub Pages und lädt sie hoch |
| `einrichten.js`, `tunnel.js`, `nachrichten.js` | Einrichtung, Online-Schalter, Nachrichten lesen |
| `tests/`, `browser-tests/` | Automatische Tests und Browser-Tests |
| `SPICKZETTEL.md` | Erklärung für Gespräche: kurz, ehrlich, mit Fragen und Antworten |

## Tests

`npm test` prüft, ohne Browser, unter anderem: die Rechen- und Prüf-Teile des Notizbuchs (auch mit absichtlich bösartigen Eingaben),
alle Nachrichten-Vorlagen in allen Sprachen, dass beim Zusammensetzen nichts als Code eingeschleust werden kann,
dass im fertigen Bau nur erlaubte Dateien liegen und jede Seite ihre eigene Sicherheitsregel hat,
und den Server (gesperrte Pfade, Pfad-Tricks, Audio in Teilen).

### Tests im Browser

Diese Tests öffnen die Seiten in einem echten Browser und bedienen sie wie ein Mensch. Sie starten und beenden ihre Server selbst.
Einmalig vorbereiten (das trägt nichts in `package.json` ein): `npm install --no-save playwright-core axe-core`.
Danach `npm run test:browser`. Benutzt wird dein installiertes Google Chrome.

- `browser-tests/notizbuch.mjs`: anlegen, bearbeiten, löschen mit Rückgängig, Nachrichten in allen Sprachen, Sichern und Wiederherstellen,
  bösartige und kaputte Dateien, kaputter oder gesperrter Speicher, Handy-Ansicht.
- `browser-tests/sicherheit.mjs`: zwölf Angriffsarten aus der Seite heraus. Ein „fremder“ Test-Server zählt, was bei ihm ankommt. Es muss 0 sein.
  Geprüft wird der Server wie hinter dem Tunnel und der fertige Bau wie bei GitHub Pages.
- `browser-tests/barrierefreiheit.mjs`: alle Seiten und Fenster mit axe-core (WCAG 2.0, 2.1 und 2.2, Stufe A und AA).

## Nicht in diesem Repository (mit Absicht)

- `.env`: die geheimen Schlüssel. Auf einem neuen Rechner mit `npm run einrichten` neu eintragen.
- `daten/`: die Nachrichten aus dem Formular. Vorher mit `npm run nachrichten` lesen und aufbewahren.
- `node_modules/` und `docs/`: entstehen von selbst.

## Live-Seite

Die Live-Seite liegt in einem **zweiten, öffentlichen** Repository mit unauffälligem Namen.
GitHub Pages braucht im kostenlosen Tarif ein öffentliches Repository.
Beim Anlegen bei „Hash algorithm“ den Standard **SHA-1** lassen. SHA-256 passt nicht zu diesem Projekt.
`npm run einrichten` führt durch die Schritte.
`npm run veroeffentlichen` ersetzt dort jedes Mal den ganzen Inhalt.
Ein Repository mit Quellcode, wie dieses hier, überschreibt es nie.
Veröffentlicht werden nur geprüfte Sprachen und nur die Dateien aus `oeffentlich.js`.

## Noch offen

- **LinkedIn-Link:** in `einstellungen.json` bei `linkedin` eintragen. Bis dahin zeigt die Seite keinen LinkedIn-Knopf.
- **Impressum und Datenschutz:** in `einstellungen.json` bei `rechtliches` Name, Adresse und E-Mail eintragen, die Texte prüfen
  und dann `geprueft` auf `true` setzen. Diese Angaben stehen später öffentlich. Trag nur ein, was du wirklich veröffentlichen willst.
- **Spanisch und Arabisch im Notizbuch:** die Vorlagen in `texte/vorlagen.json` Zeile für Zeile prüfen, anpassen
  und dann bei `vorlagen_sprachen` auf `true` setzen.
- **Foto und Standort (optional):** in `einstellungen.json` bei `foto` (zum Beispiel `bilder/adam.jpg`) und `standort`.
- **KI-Hinweis (optional):** bei `ki_hinweis` auf `true`, sobald du die Seite im `SPICKZETTEL.md` verstanden hast.
