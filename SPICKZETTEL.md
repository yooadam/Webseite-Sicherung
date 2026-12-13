# Spickzettel: Das Netzwerk-Notizbuch im Gespräch erklären

Nur für dich, steht nicht auf der Webseite. Ziel: Du kannst jede Frage zum Notizbuch ehrlich und ruhig beantworten.

**Die wichtigste Regel:** Sag nur, was stimmt. Ein einziger übertriebener Satz kostet mehr Vertrauen,
als alle guten Sätze bringen. Was du erst sagen darfst, wenn es stimmt, steht im Abschnitt „Bevor du es sagst“.

---

## 1. In 30 Sekunden

**Deutsch:**
„Ich habe ein Notizbuch für nach Gesprächen gebaut: wer, wo, worüber und wann ich nachfasse. Mit einem Klick wird daraus
ein Nachrichten-Entwurf, auf Deutsch oder Englisch (auch Spanisch und Arabisch, sobald ich sie geprüft habe).
Es läuft nur in meinem Browser, ohne Konto. Die Einträge verlassen mein Gerät nicht. Ich zeige dir gern, wie es funktioniert.“

**English:**
“I built a notebook for after conversations: who, where, what about, and when I'll follow up. One click turns it into a
message draft in German or English (and Spanish and Arabic once I've reviewed them). It runs only in my browser, no account.
The entries never leave my device. Happy to show you how it works.”

---

## 2. Was daran besonders ist, und was nicht

**Nicht neu:** Es gibt viele Werkzeuge dieser Art für Studierende, zum Beispiel Weaver, Retrn, Dex, Reach, Careerkit Netzwerk,
tapd und OfferFlow. Ich habe nur ihre Webseiten gelesen, nicht ausprobiert. Das ist gut: Es zeigt, dass der Bedarf echt ist.
Sag deshalb nie „so etwas gibt es noch nicht“.

**Besonders (und belegbar):**
1. **Kein Konto, kein Server, keine Cloud.** Die Einträge liegen nur im Browser auf deinem Gerät. Die Anbieter, die ich gelesen habe,
   arbeiten laut ihren Seiten mit Konto und Cloud. Beweis für deins: Abschnitt 4.
2. **Nachrichten-Vorlagen in mehreren Sprachen**, auch Arabisch und Spanisch. Bei den anderen habe ich dazu nichts gefunden.
   Das ist keine Garantie, sag also „soweit ich gesehen habe“.
3. **Für die Uni gedacht:** Professor/in ist ein eigener Kontakttyp, mit förmlichem Ton und Anrede mit Titel.
   Die meisten Werkzeuge zielen auf Bewerbungen in Firmen.
4. **Keine KI beim Benutzen.** Die Vorlagen sind feste Texte, die du ändern kannst. Nichts wird an einen KI-Dienst geschickt,
   nichts wird erfunden.
5. **Du kannst es erklären.** Das ist dein eigentlicher Vorteil, dafür ist dieser Zettel da.

---

## 3. Wie es funktioniert (einfach erklärt)

- **Eine Webseite aus Dateien.** Dein Browser lädt sie und führt das Programm `notizbuch.js` *bei dir* aus. Es gibt keinen Server,
  der deine Eingaben bekommt.
- **Speicher im Browser** („localStorage“): ein kleiner Speicher, den jede Webseite für sich hat. Er bleibt nach dem Schließen.
  Mit „Datei sichern“ machst du eine Kopie, mit „Datei wiederherstellen“ holst du sie zurück.
- **Vorlagen mit Lücken.** In den Texten stehen Platzhalter wie `{first}` oder `{topic}`. Das Notizbuch setzt deine Angaben ein.
  Was in `[[ ]]` steht, kommt nur vor, wenn du es ausgefüllt hast. So gibt es keine halben Sätze.
- **Eine Sicherheitsregel für jede Seite** („Content-Security-Policy“). Die Seite sagt dem Browser, was sie darf. Beim Notizbuch:
  keine Verbindungen nach außen, keine fremden Skripte, Bilder oder Schriften, kein Code aus Texten. Der Browser setzt das durch.
- **Texte werden nie als Code behandelt.** Alles, was du tippst oder aus einer Datei lädst, wird nur als Text angezeigt.

---

## 4. Beweisen statt behaupten

**Demo in 60 Sekunden (am Handy):**
Notizbuch öffnen, „Beispiele laden“, bei einer Karte auf „Nachricht“ tippen, die Sprache wechseln, „Text kopieren“.

**„Nichts wird gesendet“ vorführen (am Laptop):**
1. Seite öffnen, Entwickler-Werkzeuge öffnen (Rechtsklick, „Untersuchen“), Reiter **Netzwerk**.
2. Seite neu laden, danach das Notizbuch benutzen.
3. Nach dem Laden kommt nichts mehr dazu, höchstens eigene kleine Bilddateien der Seite (zum Beispiel das Pfeil-Symbol in Auswahlfeldern).
   Es gibt keine Anfrage mit Daten und keine zu fremden Adressen.
4. Zusätzlich: Flugmodus einschalten, nachdem die Seite geladen ist. Das Notizbuch funktioniert weiter.

---

## 5. Fragen und Antworten

**Wo werden die Daten gespeichert?**
Im Browser auf deinem Gerät. Nicht bei mir, auf keinem Server.

**Warum kein Konto?**
Was ich nicht habe, kann nicht gestohlen werden. Der Preis: Es gibt keine Synchronisation zwischen Geräten. Dafür gibt es die Datei-Sicherung.

**Wie kannst du beweisen, dass nichts gesendet wird?**
Abschnitt 4. Außerdem habe ich es getestet: zwölf Angriffsarten aus der Seite heraus (zum Beispiel heimliche Verbindungen, fremde Skripte,
Code aus Texten). Alle wurden blockiert. Ein fremder Test-Server, der jede Anfrage zählt, hat nichts bekommen.

**Was passiert, wenn jemand eine manipulierte Sicherungsdatei lädt?**
Jede Datei wird geprüft: nur bekannte Felder, begrenzte Längen, höchstens 500 Kontakte und 1 MB. Nichts davon wird als Code ausgeführt.
Das habe ich mit absichtlich bösartigen Dateien getestet.

**Was ist eine Content-Security-Policy?**
Eine Sicherheitsregel, die die Seite dem Browser mitgibt: „Das darf ich, alles andere nicht.“ Ich habe sie für jede Seite einzeln festgelegt.
Die Werkzeug-Seiten dürfen gar nichts nach außen senden, nur die Startseite darf dem Kontaktformular schreiben.

**Warum Vorlagen und keine KI?**
Vorlagen sind vorhersehbar, nichts verlässt das Gerät und es wird nichts erfunden. Du liest den Entwurf und machst ihn zu deinem.

**Hast du das allein gebaut?** (Antworte so nur, wenn es stimmt, siehe Abschnitt 6.)
„Ich habe es mit KI-Unterstützung gebaut. Ich habe entschieden, was es können soll und für wen, habe es mit Tests geprüft
und kann erklären, wie es funktioniert.“

**Wie hast du es getestet?**
Abschnitt 7: automatische Tests, Tests im echten Browser, ein Test auf Barrierefreiheit. Und bei den Tests habe ich echte Fehler gefunden und behoben.

**Was kann es nicht?**
Abschnitt 8. Sag das offen, es wirkt stark.

**Wie würdest du es weiterentwickeln?**
Als App aufs Home-Display legen und offline neu ladbar machen, Erinnerungen als Kalenderdatei, die Sicherung mit einem Passwort verschlüsseln,
weitere Sprachen, und vor allem Rückmeldungen von Menschen, die es wirklich benutzen.

**Ist das DSGVO-konform?**
„Ich sammle keine Daten, die Einträge bleiben auf dem Gerät. Ich bin aber kein Jurist.“ Mehr nicht behaupten.

---

## 6. Bevor du es sagst

| Du willst sagen … | Dann muss vorher stimmen … |
|---|---|
| „Ich benutze es selbst.“ | Du hast es bei mindestens einem echten Gespräch benutzt. |
| „Ich habe es mit … Leuten getestet.“ | Du hast echte Menschen gebeten, es auszuprobieren, und ihre ehrliche Rückmeldung notiert. |
| „Es gibt Vorlagen auf Spanisch und Arabisch.“ | Du hast jede Zeile geprüft und in `einstellungen.json` bei `vorlagen_sprachen` auf `true` gestellt. |
| „Ich kann jede Zeile erklären.“ | Du kannst die acht Fragen unten beantworten. |
| „Meine Seite ist live.“ | Du hast sie veröffentlicht (GitHub Pages) und den Link selbst ausprobiert. |

**Verständnis-Check (kannst du das in eigenen Worten?):**
1. Wo liegen die Einträge, und was passiert, wenn man die Browser-Daten löscht?
2. Was macht `[[ … ]]` in einer Vorlage?
3. Was bedeutet `connect-src 'none'`, und wie hast du das geprüft?
4. Was passiert mit einer manipulierten Sicherungsdatei?
5. Warum gibt es keine Nachricht, die das Notizbuch selbst verschickt?
6. Wie kommt die Anrede „Sehr geehrte Frau Prof. Dr. Müller,“ zustande?
7. Warum werden Spanisch und Arabisch erst nach deiner Prüfung veröffentlicht?
8. Was kann das Notizbuch nicht? (Abschnitt 8)

---

## 7. Zahlen (Stand heute, du kannst sie selbst nachprüfen)

| Was | Ergebnis | So prüfst du es |
|---|---|---|
| Automatische Tests | 56 bestanden, 0 Fehler | `npm test` |
| Tests im Browser (Notizbuch) | 88 Prüfungen bestanden | `npm run test:browser` |
| Sicherheit im Browser | 46 Prüfungen bestanden (je 23 am Server und am fertigen Bau), 12 Angriffsarten blockiert, fremder Server: 0 Anfragen | `npm run test:browser` |
| Barrierefreiheit | 13 Seiten und Fenster, 0 Verstöße (WCAG 2.2, Stufe A und AA, mit axe-core) | `npm run test:browser` |

Dazu gehört: „Keine Verstöße“ heißt nicht „perfekt für alle“. Ein Werkzeug findet nur einen Teil. Und die Prüfungen sind meine eigenen, es gab keine externe Prüfung.
Für `npm run test:browser` einmal vorbereiten (siehe `README.md`): `npm install --no-save playwright-core axe-core`.

---

## 8. Grenzen (ehrlich)

- Die Einträge sind **nicht verschlüsselt**. Wer dein entsperrtes Gerät oder dein Browser-Profil benutzen kann, kann sie lesen.
- Löschst du die Browser-Daten oder wechselst das Gerät, sind die Einträge weg. Darum die Datei-Sicherung.
- Das Notizbuch **erinnert nicht von allein** (keine Benachrichtigungen). Du siehst die Fälligkeiten, wenn du es öffnest.
- Es funktioniert nach dem Laden ohne Netz. **Neu laden ohne Netz** geht nicht, es ist keine Offline-App.
- Alle Seiten unter `deinname.github.io` teilen sich den Browser-Speicher. Veröffentliche dort nichts, was du nicht selbst kontrollierst.
- Bei GitHub Pages kommt die Sicherheitsregel als Meta-Tag in der Seite, nicht als Server-Einstellung. Dadurch kann die Seite in einem fremden Rahmen
  eingebettet werden (ein Schutz gegen „Clickjacking“ geht nur mit Server-Einstellungen).
- Höchstens 500 Kontakte. Die Spanisch- und Arabisch-Vorlagen sind Entwürfe, bis du sie geprüft hast.
- In Safari bei lokal geöffneten Dateien habe ich es nicht getestet, nimm dort `npm start` oder die Live-Seite.

---

## 9. Kleines Wörterbuch

- **Browser-Speicher (localStorage):** Ein kleiner Speicher in deinem Browser, getrennt pro Webseite.
- **Server:** Ein Computer im Internet, der Seiten ausliefert und Eingaben annehmen kann. Das Notizbuch braucht keinen.
- **Cloud:** Speicher bei einem Anbieter im Internet.
- **Content-Security-Policy:** Die Sicherheitsregel, die eine Seite dem Browser mitgibt.
- **Platzhalter:** Eine Lücke in einer Vorlage, zum Beispiel `{topic}`, die das Notizbuch füllt.
- **Entwurf (bei den Sprachen):** Eine Übersetzung, die noch nicht geprüft ist und deshalb nur du siehst.
