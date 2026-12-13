// Vorlage der Seite "Netzwerk-Notizbuch". Das Verhalten steckt in notizbuch.js, die Texte in texte/<sprache>.json.

'use strict';

const { html, jsonBlock } = require('./html.js');
const B = require('./bausteine.js');

const options = (items) => items.map((x) => html`<option value="${x.value}">${x.label}</option>`);

module.exports = function notizbuch(c) {
  const { t, list } = c;
  const langs = c.templateLangNames();
  const withLangs = (text) => text.replaceAll('{langs}', langs);
  const checks = (items) => items.map((text) => html`<li>${B.icon('check')}<span>${text}</span></li>`);

  const langOptions = Object.entries(c.templateSets).map(([code, set]) =>
    html`<option value="${code}" lang="${code}">${set.label}${set.draft ? t('notebook.js.draftSuffix') : ''}</option>`);

  const main = html`
    <!-- ============================== KOPF ============================== -->
    <section class="page-head" aria-labelledby="t-nb">
      <div class="wrap">
        <p class="kicker">${t('notebook.kicker')}</p>
        <h1 class="page-head__title" id="t-nb">${t('notebook.title')}</h1>
        <p class="page-head__lead">${withLangs(t('notebook.lead'))}</p>
        <ul class="facts">
          ${checks(list('notebook.facts'))}
        </ul>
      </div>
    </section>


    <!-- ============================== WERKZEUG ============================== -->
    <section class="nb" aria-labelledby="t-nb-tool" data-nb>
      <div class="wrap">
        <h2 class="sr-only" id="t-nb-tool">${t('notebook.tool_title')}</h2>
        <noscript><p class="notice">${t('notebook.noscript')}</p></noscript>

        <div class="nb__bar">
          <ul class="nb__stats" aria-label="${t('notebook.stats_aria')}">
            <li data-nb-stat-box="due"><strong data-nb-stat="due">0</strong><span>${t('notebook.stats.due')}</span></li>
            <li><strong data-nb-stat="week">0</strong><span>${t('notebook.stats.week')}</span></li>
            <li><strong data-nb-stat="all">0</strong><span>${t('notebook.stats.all')}</span></li>
          </ul>
          <button class="btn btn--primary" type="button" data-nb-add>${t('notebook.add')} ${B.icon('plus')}</button>
        </div>

        <p class="nb__notice" data-nb-notice role="status" hidden></p>

        <div data-nb-list></div>

        <div class="nb-empty" data-nb-empty hidden>
          <h2 class="nb-empty__title">${t('notebook.empty.title')}</h2>
          <p>${t('notebook.empty.text')}</p>
          <div class="nb-empty__actions">
            <button class="btn btn--primary" type="button" data-nb-add>${t('notebook.empty.add')} ${B.icon('plus')}</button>
            <button class="btn btn--ghost" type="button" data-nb-examples>${t('notebook.empty.examples')}</button>
          </div>
        </div>
      </div>
    </section>


    <!-- ============================== ERKLÄRUNG ============================== -->
    <section class="section section--soft nb-info" id="how" aria-labelledby="t-nb-how">
      <div class="wrap">
        <div class="nb-info__grid">
          <div class="reveal">
            <h2 class="h3" id="t-nb-how">${t('notebook.how.title')}</h2>
            <ol class="steps">
              ${list('notebook.how.items').map((text) => html`<li>${text}</li>`)}
            </ol>
          </div>

          <div class="reveal">
            <h2 class="h3">${t('notebook.safe.title')}</h2>
            <ul class="checklist">
              ${checks(list('notebook.safe.items'))}
            </ul>
          </div>

          <div class="reveal">
            <h2 class="h3">${t('notebook.limits.title')}</h2>
            <ul class="bullets">
              ${list('notebook.limits.items').map((text) => html`<li>${text}</li>`)}
            </ul>
          </div>
        </div>

        ${c.cfg.ki_hinweis ? html`<p class="nb-made reveal">${t('notebook.made')}</p>` : ''}

        <div class="nb-data reveal">
          <div>
            <h2 class="h3">${t('notebook.data.title')}</h2>
            <p>${t('notebook.data.text')}</p>
          </div>
          <div class="nb-data__actions">
            <button class="btn btn--ghost btn--small" type="button" data-nb-backup>${t('notebook.data.backup')}</button>
            <button class="btn btn--ghost btn--small" type="button" data-nb-restore>${t('notebook.data.restore')}</button>
            <input type="file" accept="application/json,.json" data-nb-file hidden>
            <button class="btn btn--ghost btn--small" type="button" data-nb-examples-remove hidden>${t('notebook.data.examples_remove')}</button>
            <button class="btn btn--ghost btn--small btn--danger" type="button" data-nb-delete-all>${t('notebook.data.delete_all')}</button>
          </div>
        </div>
      </div>
    </section>


    <!-- ============================== DIALOG: KONTAKT ============================== -->
    <dialog class="dialog" data-nb-dialog="form" aria-labelledby="nb-form-title">
      <form class="dialog__form" method="dialog" novalidate data-nb-form>
        <div class="dialog__head">
          <h2 id="nb-form-title" data-nb-form-title>${t('notebook.form.add_title')}</h2>
          <button class="icon-btn" type="button" data-nb-close aria-label="${t('notebook.form.close')}">${B.icon('close')}</button>
        </div>

        <div class="dialog__grid">
          <div class="field">
            <label for="nb-first">${t('notebook.form.first')}</label>
            <input class="input" id="nb-first" name="first" type="text" maxlength="60" autocomplete="off">
          </div>
          <div class="field">
            <label for="nb-last">${t('notebook.form.last')}</label>
            <input class="input" id="nb-last" name="last" type="text" maxlength="60" autocomplete="off">
          </div>
          <div class="field">
            <label for="nb-title">${t('notebook.form.title')}</label>
            <input class="input" id="nb-title" name="title" type="text" maxlength="30" autocomplete="off" aria-describedby="nb-title-hint">
            <p class="field__hint" id="nb-title-hint">${t('notebook.form.title_hint')}</p>
          </div>
          <div class="field">
            <label for="nb-salutation">${t('notebook.form.salutation')}</label>
            <select class="input" id="nb-salutation" name="salutation">${options(list('notebook.salutations'))}</select>
          </div>
          <div class="field">
            <label for="nb-type">${t('notebook.form.type')}</label>
            <select class="input" id="nb-type" name="type">${options(list('notebook.types'))}</select>
          </div>
          <div class="field">
            <label for="nb-met">${t('notebook.form.met')}</label>
            <input class="input" id="nb-met" name="met" type="date" required>
          </div>
          <div class="field dialog__wide">
            <label for="nb-place">${t('notebook.form.place')}</label>
            <input class="input" id="nb-place" name="place" type="text" maxlength="80" autocomplete="off" aria-describedby="nb-place-hint">
            <p class="field__hint" id="nb-place-hint">${t('notebook.form.place_hint')}</p>
          </div>
          <div class="field dialog__wide">
            <label for="nb-topic">${t('notebook.form.topic')}</label>
            <input class="input" id="nb-topic" name="topic" type="text" maxlength="80" autocomplete="off" aria-describedby="nb-topic-hint">
            <p class="field__hint" id="nb-topic-hint">${t('notebook.form.topic_hint')}</p>
          </div>
          <div class="field dialog__wide">
            <label for="nb-next">${t('notebook.form.next')}</label>
            <input class="input" id="nb-next" name="next" type="text" maxlength="120" autocomplete="off" aria-describedby="nb-next-hint">
            <p class="field__hint" id="nb-next-hint">${t('notebook.form.next_hint')}</p>
          </div>
          <div class="field">
            <label for="nb-due">${t('notebook.form.due')}</label>
            <input class="input" id="nb-due" name="due" type="date">
          </div>
          <div class="field">
            <label for="nb-lang">${t('notebook.form.lang')}</label>
            <select class="input" id="nb-lang" name="lang">${langOptions}</select>
          </div>
          <div class="field">
            <label for="nb-tone">${t('notebook.form.tone')}</label>
            <select class="input" id="nb-tone" name="tone">${options(list('notebook.tones'))}</select>
          </div>
          <div class="field dialog__wide">
            <label for="nb-notes">${t('notebook.form.notes')}</label>
            <textarea class="input" id="nb-notes" name="notes" maxlength="600" rows="3" aria-describedby="nb-notes-hint"></textarea>
            <p class="field__hint" id="nb-notes-hint">${t('notebook.form.notes_hint')}</p>
          </div>
        </div>

        <p class="form__status" data-nb-form-error role="alert"></p>

        <div class="dialog__foot">
          <button class="btn btn--ghost" type="button" data-nb-close>${t('notebook.form.cancel')}</button>
          <button class="btn btn--primary" type="submit">${t('notebook.form.save')}</button>
        </div>
      </form>
    </dialog>


    <!-- ============================== DIALOG: NACHRICHT ============================== -->
    <dialog class="dialog dialog--wide" data-nb-dialog="message" aria-labelledby="nb-msg-title">
      <div class="dialog__form">
        <div class="dialog__head">
          <h2 id="nb-msg-title">${t('notebook.msg.title')}</h2>
          <button class="icon-btn" type="button" data-nb-close aria-label="${t('notebook.msg.close')}">${B.icon('close')}</button>
        </div>
        <p class="dialog__sub" data-nb-msg-for></p>

        <div class="dialog__grid">
          <div class="field">
            <label for="nb-msg-template">${t('notebook.msg.template')}</label>
            <select class="input" id="nb-msg-template" data-nb-msg="template">${options(list('notebook.msg.templates'))}</select>
          </div>
          <div class="field">
            <label for="nb-msg-lang">${t('notebook.msg.lang')}</label>
            <select class="input" id="nb-msg-lang" data-nb-msg="lang">${langOptions}</select>
          </div>
          <div class="field">
            <label for="nb-msg-tone">${t('notebook.msg.tone')}</label>
            <select class="input" id="nb-msg-tone" data-nb-msg="tone">${options(list('notebook.tones'))}</select>
          </div>
          <div class="field">
            <label for="nb-msg-me">${t('notebook.msg.me')}</label>
            <input class="input" id="nb-msg-me" data-nb-msg="me" type="text" maxlength="60" autocomplete="off">
          </div>
          <p class="field__hint dialog__wide" data-nb-msg-draft hidden>${t('notebook.msg.draft')}</p>
          <div class="field dialog__wide">
            <label for="nb-msg-subject">${t('notebook.msg.subject')}</label>
            <div class="copyrow">
              <input class="input" id="nb-msg-subject" data-nb-msg="subject" type="text" dir="auto" readonly>
              <button class="btn btn--ghost btn--small" type="button" data-nb-copy="subject">${t('notebook.msg.copy_subject')}</button>
            </div>
          </div>
          <div class="field dialog__wide">
            <label for="nb-msg-text">${t('notebook.msg.text')}</label>
            <textarea class="input" id="nb-msg-text" data-nb-msg="text" rows="13" dir="auto" aria-describedby="nb-msg-hint"></textarea>
            <p class="field__hint" id="nb-msg-hint">${t('notebook.msg.hint')}</p>
          </div>
        </div>

        <p class="form__status form__status--ok" data-nb-msg-status role="status"></p>

        <div class="dialog__foot">
          <button class="btn btn--ghost" type="button" data-nb-close>${t('notebook.msg.close')}</button>
          <button class="btn btn--primary" type="button" data-nb-copy="text">${t('notebook.msg.copy_text')}</button>
        </div>
      </div>
    </dialog>


    <!-- ============================== DIALOG: ERINNERUNG ============================== -->
    <dialog class="dialog dialog--small" data-nb-dialog="reminder" aria-labelledby="nb-rem-title">
      <div class="dialog__form">
        <h2 id="nb-rem-title">${t('notebook.reminder.title')}</h2>
        <p>${t('notebook.reminder.text')}</p>
        <div class="choices">
          <button class="btn btn--ghost" type="button" data-nb-remind="7">${t('notebook.reminder.week')}</button>
          <button class="btn btn--ghost" type="button" data-nb-remind="30">${t('notebook.reminder.month')}</button>
          <button class="btn btn--ghost" type="button" data-nb-remind="90">${t('notebook.reminder.quarter')}</button>
          <button class="btn btn--ghost" type="button" data-nb-remind="0">${t('notebook.reminder.never')}</button>
        </div>
        <div class="dialog__foot">
          <button class="btn btn--ghost" type="button" data-nb-close>${t('notebook.reminder.cancel')}</button>
        </div>
      </div>
    </dialog>


    <!-- ============================== DIALOG: ALLES LÖSCHEN ============================== -->
    <dialog class="dialog dialog--small" data-nb-dialog="confirm" aria-labelledby="nb-confirm-title">
      <div class="dialog__form">
        <h2 id="nb-confirm-title">${t('notebook.confirm.title')}</h2>
        <p>${t('notebook.confirm.text')}</p>
        <div class="dialog__foot">
          <button class="btn btn--ghost" type="button" data-nb-close>${t('notebook.confirm.no')}</button>
          <button class="btn btn--primary btn--danger-solid" type="button" data-nb-confirm-yes>${t('notebook.confirm.yes')}</button>
        </div>
      </div>
    </dialog>

    <div class="toast" data-nb-toast role="status" aria-live="polite"></div>

    ${jsonBlock('nb-vorlagen', c.templateSets)}
`;

  return B.page(c, {
    headHtml: B.head(c, {
      title: `${t('notebook.seo_title')} – ${c.cfg.name}`,
      description: withLangs(t('notebook.seo_description'))
    }),
    icons: ['arrow', 'up', 'check', 'plus', 'close'],
    headerHtml: B.subHeader(c),
    main,
    footerHtml: B.footer(c),
    scripts: ['script.js', 'notizbuch.js'],
    // Beschriftungen, die das Skript beim Aufbau der Karten braucht, kommen aus denselben Texten wie der Rest der Seite
    textsExtra: {
      ...c.obj('notebook.js'),
      cardTopic: t('notebook.card.topic'),
      cardNext: t('notebook.card.next'),
      cardNotes: t('notebook.card.notes'),
      cardExample: t('notebook.card.example'),
      cardMessage: t('notebook.card.message'),
      cardDone: t('notebook.card.done'),
      cardEdit: t('notebook.card.edit'),
      cardDelete: t('notebook.card.delete'),
      formAddTitle: t('notebook.form.add_title'),
      formEditTitle: t('notebook.form.edit_title'),
      group_due: t('notebook.groups.due'),
      group_soon: t('notebook.groups.soon'),
      group_none: t('notebook.groups.none'),
      meMissing: t('notebook.msg.me_missing')
    }
  });
};
