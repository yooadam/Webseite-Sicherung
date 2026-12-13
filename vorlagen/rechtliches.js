// Impressum und Datenschutz (nur auf Deutsch, so wie das Gesetz es verlangt).
// Deine Angaben trägst du einmal in einstellungen.json unter "rechtliches" ein.

'use strict';

const { html } = require('./html.js');
const B = require('./bausteine.js');

function person(c) {
  const r = c.cfg.rechtliches;
  return {
    name: r.name || '[Vorname Nachname]',
    street: r.strasse || '[Straße und Hausnummer]',
    city: r.ort || '[PLZ und Ort]',
    email: r.email || '[deine E-Mail-Adresse]'
  };
}

function frame(c, { id, title, current, body }) {
  return B.page(c, {
    headHtml: B.head(c, { title: `${title} – ${c.cfg.name}` }),
    icons: ['arrow', 'up'],
    headerHtml: B.subHeader(c),
    main: html`
    <div class="wrap legal">
      <a class="legal__back" href="${c.href('start')}">${B.icon('arrow')}${c.t('ui.back_home')}</a>
      <h1>${title}</h1>

${body}
    </div>
`,
    footerHtml: B.footer(c, { current, linkedin: false }),
    scripts: ['script.js'],
    mainId: 'content'
  });
}

function impressum(c) {
  const p = person(c);
  const open = !c.cfg.rechtliches.geprueft;
  return frame(c, {
    title: 'Impressum',
    current: 'impressum',
    body: html`${open ? html`      <!-- Diesen Kasten verschwindet, sobald in einstellungen.json bei "rechtliches" geprueft auf true steht -->
      <div class="notice">
        <strong>Vorlage – bitte ausfüllen.</strong> Ersetze alles in [eckigen Klammern] durch deine echten Angaben und lösche danach diesen Kasten.
        Das ist eine Vorlage und keine Rechtsberatung. Ob du ein Impressum brauchst und welche Angaben nötig sind, hängt von deinem Fall ab.
      </div>

` : ''}      <h2>Angaben gemäß § 5 DDG</h2>
      <p>${p.name}<br>${p.street}<br>${p.city}</p>

      <h2>Kontakt</h2>
      <p>E-Mail: ${p.email}</p>

      <h2>Verantwortlich für den Inhalt</h2>
      <p>${p.name}, Anschrift wie oben</p>

      <h2>Haftung für Inhalte</h2>
      <p>Ich bin für die Inhalte dieser Seiten nach den allgemeinen Gesetzen verantwortlich. Wenn du einen Fehler oder eine Rechtsverletzung bemerkst, schreib mir bitte kurz. Ich korrigiere oder entferne den Inhalt dann so schnell wie möglich.</p>

      <h2>Haftung für Links</h2>
      <p>${c.cfg.linkedin ? 'Diese Seite enthält Links zu externen Seiten (z. B. LinkedIn).' : 'Diese Seite kann Links zu externen Seiten enthalten.'} Auf deren Inhalte habe ich keinen Einfluss und prüfe sie nicht dauerhaft. Für die Inhalte verlinkter Seiten sind deren Betreiber verantwortlich. Wenn mir eine Rechtsverletzung bekannt wird, entferne ich den Link umgehend.</p>

      <h2>Urheberrecht</h2>
      <p>Die Texte und Gestaltung dieser Seite stammen von mir. Wenn du etwas davon verwenden möchtest, frag mich bitte vorher.</p>`
  });
}

function datenschutz(c) {
  const p = person(c);
  const open = !c.cfg.rechtliches.geprueft;
  return frame(c, {
    title: 'Datenschutz',
    current: 'datenschutz',
    body: html`${open ? html`      <!-- Diesen Kasten verschwindet, sobald in einstellungen.json bei "rechtliches" geprueft auf true steht -->
      <div class="notice">
        <strong>Vorlage – bitte prüfen und ausfüllen.</strong> Ersetze alles in [eckigen Klammern] und kontrolliere, ob die Angaben zu deiner Seite passen
        (vor allem der Abschnitt „Bereitstellung der Seite“, falls du den Anbieter wechselst). Das ist eine Vorlage und keine Rechtsberatung.
      </div>

` : ''}      <h2>Kurz gesagt</h2>
      <p>Diese Seite setzt keine Cookies, nutzt keine Analyse- oder Werbe-Werkzeuge und lädt keine Schriften oder Skripte von fremden Servern. Persönliche Daten verarbeite ich nur, wenn du mir über das Kontaktformular schreibst.</p>

      <h2>Verantwortlich</h2>
      <p>${p.name}<br>${p.street}<br>${p.city}<br>E-Mail: ${p.email}</p>

      <h2>Bereitstellung der Seite</h2>
      <p>Diese Seite wird über GitHub Pages ausgeliefert (GitHub, Inc., USA). Beim Aufruf verarbeitet GitHub technisch notwendige Verbindungsdaten, zum Beispiel deine IP-Adresse, Datum und Uhrzeit sowie Browser- und Geräteangaben. Das ist nötig, damit die Seite bei dir ankommt und geschützt bleibt. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer sicheren und funktionierenden Seite).</p>
      <p>Ich selbst führe keine Zugriffsprotokolle mit IP-Adressen.</p>
      <p>[Bitte prüfen: Der Anbieter sitzt in den USA. Hier gehört hin, auf welcher Grundlage die Übermittlung erfolgt, zum Beispiel das EU-US Data Privacy Framework.]</p>

      <h2>Kontaktformular</h2>
      <p>Wenn du mir über das Formular schreibst, speichere ich deinen Namen, deine E-Mail-Adresse, das gewählte Thema, deine Nachricht, die gewählte Sprache und den Zeitpunkt. Ich nutze diese Angaben nur, um deine Anfrage zu beantworten. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Anfrage und mögliche Zusammenarbeit) bzw. lit. f DSGVO (berechtigtes Interesse an der Beantwortung von Anfragen).</p>
      <p>Beim Absenden gehen deine Angaben direkt an einen Server von mir. Die Verbindung läuft über den Dienst ngrok (ngrok, Inc., USA), der dabei technisch notwendige Verbindungsdaten wie deine IP-Adresse verarbeitet. Ngrok leitet deine Nachricht nur weiter. [Bitte prüfen, ob dieser Absatz zu deinem Aufbau passt.]</p>
      <p>Ich gebe deine Angaben nicht weiter. Ich lösche sie, sobald deine Anfrage erledigt ist, spätestens nach [6 Monaten], sofern keine gesetzliche Pflicht dagegenspricht.</p>
      <p>Zum Schutz vor Spam gibt es ein verstecktes Feld und eine Zeitprüfung. Zusätzlich zählt der Server deine Anfragen kurz im Arbeitsspeicher mit (über die IP-Adresse), um Massen-Nachrichten zu begrenzen. Diese Zählung wird nicht dauerhaft gespeichert und verschwindet nach spätestens 15 Minuten.</p>

      <h2>Netzwerk-Notizbuch</h2>
      <p>Das Notizbuch speichert deine Einträge ausschließlich im lokalen Speicher deines Browsers (localStorage) auf deinem Gerät. Sie werden weder an mich noch an andere gesendet, ich kann sie nicht sehen. Der Speicher ist nötig, damit das Notizbuch das tut, was du dort ausdrücklich nutzt. Du kannst die Einträge jederzeit im Notizbuch löschen oder über die Einstellungen deines Browsers entfernen. Was du über andere Menschen notierst, liegt in deiner Verantwortung. Schreib nur auf, was du ihnen auch zeigen könntest.</p>
${c.cfg.linkedin ? html`
      <h2>Externe Links</h2>
      <p>Wenn du auf einen Link zu LinkedIn klickst, verlässt du diese Seite. Dort gelten die Datenschutzbestimmungen von LinkedIn. Auf dieser Seite sind keine LinkedIn-Erweiterungen eingebunden, es werden also keine Daten übertragen, bevor du den Link anklickst.</p>
` : ''}
      <h2>Deine Rechte</h2>
      <p>Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Eine erteilte Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen. Schreib mir dazu einfach an die oben genannte E-Mail-Adresse.</p>
      <p>Außerdem hast du das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO).</p>

      <h2>Stand</h2>
      <p>${c.cfg.stand}</p>`
  });
}

module.exports = { impressum, datenschutz };
