// Vorlage der Startseite (Deutsch, Englisch, später Spanisch und Arabisch).
// Die Texte stehen in texte/<sprache>.json, nicht hier.

'use strict';

const { html } = require('./html.js');
const B = require('./bausteine.js');

const ROUTE_PATH = 'M60 300C130 250 170 170 250 190S360 290 420 180 480 90 520 60';

module.exports = function start(c) {
  const { t, list, cfg } = c;

  const linkedinButton = (cls, label) => cfg.linkedin
    ? html`<a class="btn ${cls} btn--ext" href="${cfg.linkedin}" target="_blank" rel="noopener noreferrer">${label} ${B.icon('ext')}</a>`
    : '';

  const rows = [...list('profile.rows')];
  if (cfg.standort) rows.push({ k: t('profile.location_label'), v: cfg.standort });

  const photo = c.photo
    ? html`<img class="profile__photo" src="${c.asset(c.photo)}" alt="${t('profile.photo_alt')}" width="800" height="800">\n          `
    : '';

  const nav = [
    { id: 'about', label: 'nav.about' },
    { id: 'built', label: 'nav.built' },
    { id: 'looking-for', label: 'nav.looking' },
    { id: 'travel', label: 'nav.travel' },
    { id: 'contact', label: 'nav.contact' }
  ];

  const main = html`
    <!-- ============================== START ============================== -->
    <section class="hero" id="start" aria-labelledby="t-hero">
      <div class="wrap hero__grid">
        <div class="hero__text">
          <p class="hero__eyebrow rise">${t('hero.eyebrow')}<span class="hero__eyebrow-more">${t('hero.eyebrow_more')}</span></p>

          <h1 class="hero__title rise d1" id="t-hero">
            <span class="hero__hi">${t('hero.hi')}</span>
            <span class="hero__name">${c.brandName}<span class="period">.</span>
              <svg class="swoosh" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 15C80 5 160 19 240 10S360 4 396 12"/></svg>
            </span>
          </h1>

          <p class="hero__lead rise d2">${t('hero.lead')}</p>

          <div class="hero__actions rise d3">
            <a class="btn btn--primary" href="#contact">${t('ui.write')} ${B.icon('arrow')}</a>
            ${linkedinButton('btn--ghost', t('hero.linkedin_btn'))}
          </div>
        </div>

        <aside class="profile rise d4" aria-labelledby="t-profile">
          ${photo}<h2 class="profile__title" id="t-profile">${t('profile.title')}</h2>
          <dl class="profile__list">
            ${rows.map((row) => html`<div><dt>${row.k}</dt><dd>${row.v}</dd></div>`)}
          </dl>
        </aside>
      </div>
    </section>


    <!-- ============================== ÜBER MICH ============================== -->
    <section class="section" id="about" aria-labelledby="t-about">
      <div class="wrap about">
        <div class="about__intro reveal">
          <p class="kicker">${t('about.kicker')}</p>
          <h2 class="h2" id="t-about">${t('about.title')}</h2>
        </div>

        <div class="about__body">
          <div class="prose reveal">
            ${list('about.paragraphs').map((text) => html`<p>${text}</p>`)}
          </div>

          <h3 class="h3 reveal">${t('about.expect_title')}</h3>
          <ul class="traits">
            ${list('about.traits').map((x) => html`<li class="trait reveal"><strong>${x.title}</strong><span>${x.text}</span></li>`)}
          </ul>

          <h3 class="h3 reveal">${t('about.path_title')}</h3>
          <ol class="timeline" data-timeline>
            ${list('about.timeline').map((x) => html`<li class="reveal${x.next ? ' is-next' : ''}"><time${x.datetime ? html` datetime="${x.datetime}"` : ''}>${x.time}</time><strong>${x.title}</strong><p>${x.text}</p></li>`)}
          </ol>
        </div>
      </div>
    </section>


    <!-- ============================== SELBST GEBAUT ============================== -->
    <section class="section section--soft" id="built" aria-labelledby="t-built">
      <div class="wrap built">
        <div class="built__text reveal">
          <p class="kicker">${t('built.kicker')}</p>
          <h2 class="h2" id="t-built">${t('built.title')}</h2>
          <div class="prose">
            <p>${t('built.text').replaceAll('{langs}', c.templateLangNames())}</p>
          </div>
          <ul class="facts">
            ${list('built.facts').map((fact) => html`<li>${B.icon('check')}<span>${fact}</span></li>`)}
          </ul>
          <div class="built__actions">
            <a class="btn btn--primary" href="${c.href('notizbuch')}">${t('built.button')} ${B.icon('arrow')}</a>
            <a class="built__more" href="${c.href('notizbuch', c.lang, '#how')}">${t('built.more')}</a>
          </div>
        </div>

        <figure class="built__art reveal" aria-hidden="true">
          <svg class="stack" viewBox="0 0 420 330">
            <g class="stack__card" transform="translate(20 14)">
              <rect width="380" height="86" rx="18"/>
              <rect class="stack__edge" x="0" y="22" width="5" height="42" rx="2.5"/>
              <circle cx="44" cy="43" r="17"/>
              <rect class="stack__bar" x="78" y="30" width="148" height="11" rx="5.5"/>
              <rect class="stack__bar stack__bar--soft" x="78" y="51" width="206" height="9" rx="4.5"/>
              <rect class="stack__pill stack__pill--due" x="296" y="30" width="66" height="26" rx="13"/>
            </g>
            <g class="stack__card" transform="translate(20 122)">
              <rect width="380" height="86" rx="18"/>
              <circle cx="44" cy="43" r="17"/>
              <rect class="stack__bar" x="78" y="30" width="118" height="11" rx="5.5"/>
              <rect class="stack__bar stack__bar--soft" x="78" y="51" width="174" height="9" rx="4.5"/>
              <rect class="stack__pill" x="296" y="30" width="66" height="26" rx="13"/>
            </g>
            <g class="stack__card" transform="translate(20 230)">
              <rect width="380" height="86" rx="18"/>
              <circle cx="44" cy="43" r="17"/>
              <rect class="stack__bar" x="78" y="30" width="164" height="11" rx="5.5"/>
              <rect class="stack__bar stack__bar--soft" x="78" y="51" width="132" height="9" rx="4.5"/>
              <rect class="stack__pill" x="296" y="30" width="66" height="26" rx="13"/>
            </g>
          </svg>
        </figure>
      </div>
    </section>


    <!-- ============================== WAS ICH SUCHE ============================== -->
    <section class="section section--soft" id="looking-for" aria-labelledby="t-looking">
      <div class="wrap">
        <div class="section__head reveal">
          <p class="kicker">${t('looking.kicker')}</p>
          <h2 class="h2" id="t-looking">${t('looking.title')}</h2>
          <p class="section__lead">${t('looking.lead')}</p>
        </div>

        <!-- Ein Klick auf eine Zeile wählt das passende Thema im Formular vor -->
        <ul class="asks">
          ${list('looking.items').map((x) => html`<li><a class="ask reveal" href="#contact" data-thema="${x.topic}">
            <span class="ask__title">${x.title}</span>
            <span class="ask__text">${x.text}</span>
            <span class="ask__go">${t('ui.write')} ${B.icon('arrow')}</span>
          </a></li>`)}
        </ul>
      </div>
    </section>


    <!-- ============================== UNTERWEGS ============================== -->
    <section class="section" id="travel" aria-labelledby="t-travel">
      <div class="wrap travel">
        <div class="travel__text reveal">
          <p class="kicker">${t('travel.kicker')}</p>
          <h2 class="h2" id="t-travel">${t('travel.title')}</h2>
          <div class="prose">
            <p>${t('travel.text')}</p>
          </div>
          <div class="visited">
            <h3 class="visited__title">${t('travel.visited_title')}</h3>
            <ul class="visited__list">
              ${list('travel.countries').map((country) => html`<li>${country}</li>`)}
            </ul>
          </div>
          <p class="travel__note">${t('travel.note')}</p>
        </div>

        <figure class="travel__art reveal" aria-hidden="true">
          <svg class="route" viewBox="0 0 560 360">
            <g class="route__globe">
              <circle cx="300" cy="185" r="150"/>
              <ellipse cx="300" cy="185" rx="100" ry="150"/>
              <ellipse cx="300" cy="185" rx="50" ry="150"/>
              <path d="M300 35v300M150 185h300M160 130h280M160 240h280M193 80h214M193 290h214"/>
            </g>
            <path class="route__line" d="${ROUTE_PATH}"/>
            <circle class="route__stop" cx="60" cy="300" r="7"/>
            <circle class="route__stop" cx="151" cy="219" r="7"/>
            <circle class="route__stop" cx="250" cy="190" r="7"/>
            <circle class="route__stop" cx="342" cy="234" r="7"/>
            <circle class="route__stop" cx="420" cy="180" r="7"/>
            <circle class="route__stop" cx="477" cy="90" r="7"/>
            <circle class="route__end" cx="520" cy="60" r="10"/>
            <text class="route__label" x="500" y="30" text-anchor="end">${t('travel.route_label')}</text>
            <circle class="route__dot" r="5">
              <animateMotion dur="10s" repeatCount="indefinite" path="${ROUTE_PATH}"/>
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.92;1" dur="10s" repeatCount="indefinite"/>
            </circle>
          </svg>
        </figure>
      </div>
    </section>


    <!-- ============================== KONTAKT ============================== -->
    <section class="section contact" id="contact" aria-labelledby="t-contact">
      <div class="wrap contact__grid">
        <div class="reveal">
          <p class="kicker">${t('contact.kicker')}</p>
          <h2 class="h2" id="t-contact">${t('contact.title')}</h2>
          <p class="contact__lead">${t('contact.lead')}</p>
${cfg.linkedin ? html`
          <div class="contact__alt">
            <p>${t('contact.alt')}</p>
            ${linkedinButton('btn--light', t('contact.linkedin_btn'))}
          </div>
` : ''}        </div>

        <div class="card reveal d2">
          <form class="form" data-form method="post" action="/api/contact" novalidate>
            <div class="field">
              <label for="f-name">${t('form.name')}</label>
              <input class="input" id="f-name" name="name" type="text" autocomplete="name" maxlength="80" required aria-describedby="e-name">
              <p class="field__error" id="e-name" aria-live="polite"></p>
            </div>

            <div class="field">
              <label for="f-email">${t('form.email')}</label>
              <input class="input" id="f-email" name="email" type="email" autocomplete="email" maxlength="120" required aria-describedby="e-email">
              <p class="field__error" id="e-email" aria-live="polite"></p>
            </div>

            <div class="field">
              <label for="f-thema">${t('form.topic')}</label>
              <select class="input" id="f-thema" name="thema">
                ${list('form.topics').map((x) => html`<option value="${x.value}">${x.label}</option>`)}
              </select>
            </div>

            <div class="field">
              <label for="f-nachricht">${t('form.message')}</label>
              <textarea class="input" id="f-nachricht" name="nachricht" maxlength="2000" required aria-describedby="e-nachricht"></textarea>
              <p class="field__error" id="e-nachricht" aria-live="polite"></p>
            </div>

            <!-- Spam-Falle: Menschen sehen dieses Feld nicht, Bots füllen es aus -->
            <div class="hp" aria-hidden="true">
              <label for="f-website">${t('form.trap')}</label>
              <input id="f-website" name="website" type="text" tabindex="-1" autocomplete="off">
            </div>

            <p class="form__status" data-status role="alert"></p>

            <button class="btn btn--primary" type="submit">${t('form.submit')} ${B.icon('arrow')}</button>

            <p class="form__note">${t('form.note_before')}<a href="${c.href('datenschutz', 'de')}">${t('form.note_link')}</a>${t('form.note_after')}</p>
            <noscript><p class="form__note">${cfg.linkedin ? t('form.noscript_linkedin') : t('form.noscript')}</p></noscript>
          </form>

          <div class="success" data-success hidden role="status">
            <span class="success__check">${B.icon('check')}</span>
            <h3>${t('success.title')}<span data-name></span>!</h3>
            <p>${t('success.text')}</p>
          </div>
        </div>
      </div>
    </section>
`;

  return B.page(c, {
    headHtml: B.head(c, { title: t('seo.title'), description: t('seo.description'), share: true, form: true }),
    icons: ['arrow', 'ext', 'up', 'check'],   // "check" wird auch im Abschnitt "Selbst gebaut" benutzt
    headerHtml: B.mainHeader(c, nav),
    main,
    footerHtml: B.footer(c),
    scripts: ['script.js'],
    textsExtra: { failed: cfg.linkedin ? t('js.failed_linkedin') : t('js.failed') }
  });
};
