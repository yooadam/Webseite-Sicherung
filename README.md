# Adam J. O. – persönliche Webseite

Persönliche Webseite auf Deutsch und Englisch, mit Kontaktformular.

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
Sprachwechsel und Formular gehen so nicht. Die englische Seite liegt in `en/index.html`.

## Befehle

| Befehl | Was passiert |
|---|---|
| `npm start` | Seite lokal ansehen (Port 8000) |
| `npm run nachrichten` | Nachrichten aus dem Kontaktformular lesen |
| `npm run einrichten` | Schlüssel für ngrok und GitHub eintragen (landen in der geheimen `.env`) |
| `npm run veroeffentlichen` | Seite zu GitHub Pages hochladen |
| `npm install`, dann `npm run online` | Formular für Besucher erreichbar machen (ngrok) |

## Was ist wo?

| Datei oder Ordner | Inhalt |
|---|---|
| `index.html`, `en/index.html` | Die Seite auf Deutsch und Englisch |
| `impressum.html`, `datenschutz.html` | Rechtliche Seiten (noch Vorlagen) |
| `style.css`, `script.js`, `boot.js` | Aussehen und Verhalten |
| `schriften/`, `bilder/` | Schriftarten und Bilder |
| `server.js` | Der kleine Server für Seite und Formular |
| `bauen.js`, `veroeffentlichen.js` | Baut die Seite für GitHub Pages und lädt sie hoch |
| `einrichten.js`, `tunnel.js`, `nachrichten.js` | Einrichtung, Online-Schalter, Nachrichten lesen |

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

## Noch offen

- **LinkedIn-Link:** Überall steht noch `https://www.linkedin.com/` als Platzhalter.
  In VS Code mit `Cmd + Shift + F` nach `linkedin.com` suchen. Es sind je drei Stellen in
  `index.html` und `en/index.html`.
- **Impressum und Datenschutz:** alles in `[eckigen Klammern]` durch echte Angaben ersetzen
  und danach den gelben Kasten löschen.
- **Foto und Standort (optional):** In `index.html` und `en/index.html` sind beide als Kommentar
  vorbereitet. Kommentarzeichen entfernen und das Foto als `bilder/adam.jpg` ablegen.
