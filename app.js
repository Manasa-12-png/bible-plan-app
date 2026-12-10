(() => {
  'use strict';

  const { PLANS, dayRefs, refsLink } = window.BiblePlan;
  const KEY = 'daily-word.v1';
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* ---------- small helpers ---------- */
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = (n) => String(n).padStart(2, '0');
  const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dstr(new Date());
  const toUTC = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
  const prettyDate = (s) => new Date(toUTC(s)).toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });
  const fmtTime = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };
  const minutesOf = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

  /* ---------- state ---------- */
  const defaults = () => ({
    plan: { id: 'year', start: today() },
    done: {},        // { planId: { dayNumber: 'YYYY-MM-DD completed' } }
    prayers: [],
    journal: [],
    reminders: []
  });

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        const s = Object.assign(defaults(), raw);
        if (!s.plan || !PLANS[s.plan.id]) s.plan = defaults().plan;
        ['prayers', 'journal', 'reminders'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
        if (!s.done || typeof s.done !== 'object') s.done = {};
        return s;
      }
    } catch (e) { /* fall through to defaults */ }
    return defaults();
  }

  let S = load();
  let tab = 'today';
  let viewDay = null;
  let prayerFilter = 'active';
  let journalQuery = '';

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Could not save. Browser storage may be full or blocked.'); }
  }

  /* ---------- plan helpers ---------- */
  const plan = () => PLANS[S.plan.id];
  const doneMap = () => S.done[S.plan.id] || {};

  function currentDay() {
    return Math.min(plan().days, Math.max(1, daysBetween(S.plan.start, today()) + 1));
  }
  const planStarted = () => daysBetween(S.plan.start, today()) >= 0;

  function missedDays() {
    if (!planStarted()) return [];
    const cur = currentDay(), m = doneMap(), out = [];
    for (let d = 1; d < cur; d++) if (!m[d]) out.push(d);
    return out;
  }

  function streak() {
    const dates = new Set();
    Object.values(S.done).forEach((m) => Object.values(m).forEach((d) => dates.add(d)));
    const d = new Date();
    if (!dates.has(dstr(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (dates.has(dstr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ---------- toast + dialog ---------- */
  let toastTimer;
  function toast(msg, ms = 3500) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  const dlg = $('#dlg');
  function openDlg(html) {
    dlg.innerHTML = html;
    if (!dlg.open) dlg.showModal();
    const f = $('input:not([type=checkbox]):not([type=date]):not([type=time]), textarea', dlg);
    if (f) f.focus();
  }
  const closeDlg = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });

  /* ---------- views ---------- */
  function render() {
    $('#date').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const views = { today: renderToday, prayer: renderPrayer, journal: renderJournal, reminders: renderReminders, settings: renderSettings };
    $('#view').innerHTML = views[tab]();
  }

  function renderToday() {
    const p = plan();
    const cur = currentDay();
    const day = viewDay == null ? cur : viewDay;
    const refs = dayRefs(S.plan.id, day);
    const m = doneMap();
    const isDone = !!m[day];
    const doneCount = Object.keys(m).length;
    const pct = Math.round((doneCount / p.days) * 100);
    const missed = missedDays();
    const st = streak();
    const recent = S.prayers.filter((x) => !x.answered).sort((a, b) => b.ts - a.ts).slice(0, 3);

    let note = '';
    if (!planStarted()) note = `<p class="notice">Your plan starts on ${esc(prettyDate(S.plan.start))}. You can read ahead below.</p>`;
    else if (day < cur) note = `<p class="muted">An earlier reading. Today is day ${cur}.</p>`;
    else if (day > cur) note = `<p class="muted">A later reading. Today is day ${cur}.</p>`;

    return `
      <section class="card hero">
        <p class="eyebrow">${esc(p.name)} · Day ${day} of ${p.days}</p>
        <h2 class="reading">${esc(refs)}</h2>
        ${note}
        <div class="actions">
          <a class="btn" href="${esc(refsLink(refs))}" target="_blank" rel="noopener">Read passage</a>
          <button class="${isDone ? 'done' : 'primary'}" data-act="toggle-done">${isDone ? 'Read ✓ (undo)' : 'Mark as read'}</button>
        </div>
        <div class="actions"><button class="link" data-act="journal-from-reading">Write a journal note on this reading</button></div>
        <div class="daynav">
          <button class="small" data-act="day-prev" ${day <= 1 ? 'disabled' : ''}>← Day ${day - 1}</button>
          ${day !== cur ? '<button class="small ghost" data-act="day-today">Back to today</button>' : ''}
          <button class="small" data-act="day-next" ${day >= p.days ? 'disabled' : ''}>Day ${day + 1} →</button>
        </div>
      </section>

      <section class="card">
        <div class="stats">
          <div><b>${doneCount}</b><span class="muted">of ${p.days} days</span></div>
          <div><b>${st}</b><span class="muted">day streak</span></div>
          <div><b>${pct}%</b><span class="muted">complete</span></div>
        </div>
        <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
        ${missed.length ? `<p class="notice">You have ${missed.length} unread day${missed.length === 1 ? '' : 's'} to catch up on. <button class="link" data-act="jump-missed">Go to day ${missed[0]}</button></p>` : ''}
      </section>

      <section class="card">
        <div class="row"><h3>Praying for</h3><button class="small" data-act="tab" data-tab="prayer">All requests</button></div>
        ${recent.length
          ? `<ul class="stack" style="padding-left:18px;margin:10px 0 0">${recent.map((x) => `<li>${esc(x.title)}${x.person ? ` <span class="muted">· ${esc(x.person)}</span>` : ''}</li>`).join('')}</ul>`
          : '<p class="muted">No open prayer requests yet.</p>'}
      </section>`;
  }

  function prayerCard(p) {
    const info = [`Added ${prettyDate(p.created)}`];
    if (p.prayedCount) info.push(`Prayed ${p.prayedCount} time${p.prayedCount === 1 ? '' : 's'}${p.lastPrayed ? `, last ${prettyDate(p.lastPrayed)}` : ''}`);
    return `
      <article class="card">
        <div class="row"><h3>${esc(p.title)}</h3>${p.person ? `<span class="tag">${esc(p.person)}</span>` : ''}</div>
        ${p.notes ? `<p class="pre">${esc(p.notes)}</p>` : ''}
        ${p.answered ? `<div class="answer"><strong>Answered ${esc(prettyDate(p.answeredOn))}</strong>${p.answerNote ? `<p class="pre">${esc(p.answerNote)}</p>` : ''}</div>` : ''}
        <p class="muted">${esc(info.join(' · '))}</p>
        <div class="actions">
          ${p.answered
            ? `<button class="small" data-act="prayer-reopen" data-id="${p.id}">Reopen</button>`
            : `<button class="small primary" data-act="prayer-prayed" data-id="${p.id}">I prayed</button>
               <button class="small" data-act="prayer-answer" data-id="${p.id}">Answered</button>`}
          <button class="small" data-act="prayer-edit" data-id="${p.id}">Edit</button>
          <button class="small danger" data-act="prayer-del" data-id="${p.id}">Delete</button>
        </div>
      </article>`;
  }

  function renderPrayer() {
    const active = S.prayers.filter((x) => !x.answered);
    const answered = S.prayers.filter((x) => x.answered);
    const list = (prayerFilter === 'answered' ? answered : active).sort((a, b) => b.ts - a.ts);
    return `
      <div class="row">
        <div class="seg" role="group" aria-label="Filter">
          <button class="${prayerFilter === 'active' ? 'on' : ''}" data-act="prayer-filter" data-f="active">Active (${active.length})</button>
          <button class="${prayerFilter === 'answered' ? 'on' : ''}" data-act="prayer-filter" data-f="answered">Answered (${answered.length})</button>
        </div>
        <button class="primary" data-act="prayer-new">New request</button>
      </div>
      ${list.length ? list.map(prayerCard).join('') : `<p class="empty">${prayerFilter === 'answered' ? 'No answered prayers yet. They will appear here.' : 'No prayer requests yet. Add the first one.'}</p>`}`;
  }

  function renderJournal() {
    const q = journalQuery.trim().toLowerCase();
    const list = S.journal
      .filter((e) => !q || `${e.title} ${e.passage} ${e.body}`.toLowerCase().includes(q))
      .sort((a, b) => (b.date.localeCompare(a.date)) || (b.updated - a.updated));
    return `
      <div class="row">
        <input type="search" id="journalSearch" placeholder="Search your notes" value="${esc(journalQuery)}" aria-label="Search journal" style="margin:0">
        <button class="primary" data-act="journal-new" style="white-space:nowrap">New entry</button>
      </div>
      ${list.length ? list.map((e) => `
        <article class="card entry" data-act="journal-open" data-id="${e.id}" tabindex="0" role="button">
          <p class="eyebrow">${esc(prettyDate(e.date))}${e.passage ? ` · ${esc(e.passage)}` : ''}</p>
          <h3>${esc(e.title || 'Untitled')}</h3>
          ${e.body ? `<p class="snippet">${esc(e.body.length > 180 ? e.body.slice(0, 180).trim() + '…' : e.body)}</p>` : ''}
        </article>`).join('')
        : `<p class="empty">${q ? 'No entries match your search.' : 'Your journal is empty. Write your first note.'}</p>`}`;
  }

  function daysLabel(days) {
    const s = [...days].sort().join(',');
    if (s === '0,1,2,3,4,5,6') return 'Every day';
    if (s === '1,2,3,4,5') return 'Weekdays';
    if (s === '0,6') return 'Weekends';
    return [...days].sort().map((d) => DAY_NAMES[d]).join(', ');
  }

  function notifStatus() {
    if (!('Notification' in window)) return '<p class="notice">This browser does not support notifications. Reminders will still appear inside the app while it is open.</p>';
    if (Notification.permission === 'granted') return '<p class="muted">Notifications are on.</p>';
    if (Notification.permission === 'denied') return '<p class="notice">Notifications are blocked for this site. Allow them in your browser settings to get alerts. Reminders still appear inside the app while it is open.</p>';
    return '<p class="notice">Turn on notifications to be alerted at reminder time. <button class="link" data-act="notif-perm">Turn on notifications</button></p>';
  }

  function renderReminders() {
    const list = [...S.reminders].sort((a, b) => a.time.localeCompare(b.time));
    return `
      <div class="row"><h2>Reminders</h2><button class="primary" data-act="reminder-new">New reminder</button></div>
      ${notifStatus()}
      <p class="muted">Reminders fire while Daily Word is open in a browser tab or installed on your home screen. They can’t wake a closed app.</p>
      ${list.length ? list.map((r) => `
        <article class="card reminder">
          <div class="row">
            <div>
              <div class="time">${esc(fmtTime(r.time))}</div>
              <strong>${esc(r.label || 'Bible reading')}</strong>
              <div class="muted">${esc(daysLabel(r.days))}</div>
            </div>
            <label class="switch" aria-label="Enabled"><input type="checkbox" data-act="reminder-toggle" data-id="${r.id}" ${r.enabled ? 'checked' : ''}><span></span></label>
          </div>
          <div class="actions">
            <button class="small" data-act="reminder-edit" data-id="${r.id}">Edit</button>
            <button class="small danger" data-act="reminder-del" data-id="${r.id}">Delete</button>
          </div>
        </article>`).join('')
        : '<p class="empty">No reminders yet. Add one for your daily reading time.</p>'}`;
  }

  function renderSettings() {
    return `
      <section class="card">
        <h2>Reading plan</h2>
        <form data-form="plan" class="stack">
          <label>Plan
            <select name="plan">${Object.entries(PLANS).map(([id, p]) => `<option value="${id}" ${id === S.plan.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
          </label>
          <p class="muted" id="planBlurb">${esc(plan().blurb)}</p>
          <label>Start date<input type="date" name="start" required value="${esc(S.plan.start)}"></label>
          <p class="muted">Progress is kept separately for each plan, so switching never loses it.</p>
          <div class="actions"><button class="primary">Save plan</button></div>
        </form>
      </section>

      <section class="card">
        <h2>Backup</h2>
        <p class="muted">Everything is stored on this device only. Export a backup file to keep it safe or move it to another device.</p>
        <div class="actions">
          <button data-act="export">Export backup</button>
          <button data-act="import">Import backup</button>
        </div>
      </section>

      <section class="card">
        <h2>Reset</h2>
        <div class="actions">
          <button class="danger" data-act="reset-progress">Reset progress for this plan</button>
          <button class="danger" data-act="wipe">Erase all data</button>
        </div>
      </section>`;
  }

  /* ---------- forms (dialogs) ---------- */
  function prayerForm(p) {
    return `<form data-form="prayer" data-id="${esc(p ? p.id : '')}">
      <h2>${p ? 'Edit' : 'New'} prayer request</h2>
      <label>Request<input name="title" required maxlength="140" value="${esc(p ? p.title : '')}" placeholder="What are you praying for?"></label>
      <label>For (person or group)<input name="person" maxlength="60" value="${esc(p ? p.person : '')}" placeholder="Optional"></label>
      <label>Notes<textarea name="notes" rows="4">${esc(p ? p.notes : '')}</textarea></label>
      <div class="actions end"><button type="button" class="ghost" data-act="dlg-close">Cancel</button><button class="primary">Save</button></div>
    </form>`;
  }

  function answerForm(p) {
    return `<form data-form="answer" data-id="${p.id}">
      <h2>Answered prayer</h2>
      <p>${esc(p.title)}</p>
      <label>How did God answer? (optional)<textarea name="note" rows="4"></textarea></label>
      <div class="actions end"><button type="button" class="ghost" data-act="dlg-close">Cancel</button><button class="primary">Mark answered</button></div>
    </form>`;
  }

  function journalForm(e, pre) {
    const v = e || { date: (pre && pre.date) || today(), passage: (pre && pre.passage) || '', title: '', body: '' };
    return `<form data-form="journal" data-id="${esc(e ? e.id : '')}">
      <h2>${e ? 'Journal entry' : 'New journal entry'}</h2>
      <div class="grid2">
        <label>Date<input type="date" name="date" required value="${esc(v.date)}"></label>
        <label>Passage<input name="passage" maxlength="80" value="${esc(v.passage)}" placeholder="e.g. John 3:1–21"></label>
      </div>
      <label>Title<input name="title" maxlength="140" value="${esc(v.title)}"></label>
      <label>Notes<textarea name="body" rows="10" placeholder="What stood out? What is God saying to you?">${esc(v.body)}</textarea></label>
      <button type="button" class="link" data-act="soap">Add S.O.A.P. prompts</button>
      <div class="actions end">
        ${e ? '<button type="button" class="danger" data-act="journal-del" data-id="' + e.id + '">Delete</button>' : ''}
        <button type="button" class="ghost" data-act="dlg-close">Cancel</button>
        <button class="primary">Save</button>
      </div>
    </form>`;
  }

  function reminderForm(r) {
    const v = r || { label: 'Daily Bible reading', time: '07:00', days: [0, 1, 2, 3, 4, 5, 6] };
    return `<form data-form="reminder" data-id="${esc(r ? r.id : '')}">
      <h2>${r ? 'Edit' : 'New'} reminder</h2>
      <label>Label<input name="label" maxlength="60" value="${esc(v.label)}"></label>
      <label>Time<input type="time" name="time" required value="${esc(v.time)}"></label>
      <div class="field">Repeat on
        <div class="days">${DAY_NAMES.map((n, i) => `<label><input type="checkbox" name="day" value="${i}" ${v.days.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
      </div>
      <div class="actions end"><button type="button" class="ghost" data-act="dlg-close">Cancel</button><button class="primary">Save</button></div>
    </form>`;
  }

  /* ---------- reminders engine ---------- */
  function fireReminder(r) {
    const title = r.label || 'Time for your Bible reading';
    const body = `Today’s reading: ${dayRefs(S.plan.id, currentDay())}`;
    toast(`${title}. ${body}`, 12000);
    if ('Notification' in window && Notification.permission === 'granted') {
      const opts = { body, tag: 'reminder-' + r.id, icon: 'icon.svg' };
      const direct = () => { try { new Notification(title, opts); } catch (e) { /* ignore */ } };
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(direct);
      } else direct();
    }
  }

  function checkReminders() {
    const now = new Date();
    const ds = dstr(now), dow = now.getDay(), nowMin = now.getHours() * 60 + now.getMinutes();
    let changed = false;
    S.reminders.forEach((r) => {
      if (!r.enabled || !r.days.includes(dow) || r.lastFired === ds) return;
      const late = nowMin - minutesOf(r.time);
      if (late >= 0 && late <= 15) { fireReminder(r); r.lastFired = ds; changed = true; }
    });
    if (changed) save();
  }

  /* ---------- actions ---------- */
  function findById(list, id) { return list.find((x) => x.id === id); }

  const actions = {
    tab(d) { tab = d.tab; window.scrollTo(0, 0); render(); },
    'dlg-close': closeDlg,

    'day-prev'() { viewDay = (viewDay == null ? currentDay() : viewDay) - 1; render(); },
    'day-next'() { viewDay = (viewDay == null ? currentDay() : viewDay) + 1; render(); },
    'day-today'() { viewDay = null; render(); },
    'jump-missed'() { viewDay = missedDays()[0]; render(); window.scrollTo(0, 0); },
    'toggle-done'() {
      const day = viewDay == null ? currentDay() : viewDay;
      const m = S.done[S.plan.id] || (S.done[S.plan.id] = {});
      if (m[day]) delete m[day];
      else { m[day] = today(); toast(`Day ${day} done. Well done!`); }
      save(); render();
    },
    'journal-from-reading'() {
      const day = viewDay == null ? currentDay() : viewDay;
      openDlg(journalForm(null, { passage: dayRefs(S.plan.id, day), date: today() }));
    },

    'prayer-filter'(d) { prayerFilter = d.f; render(); },
    'prayer-new'() { openDlg(prayerForm(null)); },
    'prayer-edit'(d) { openDlg(prayerForm(findById(S.prayers, d.id))); },
    'prayer-prayed'(d) {
      const p = findById(S.prayers, d.id);
      p.prayedCount = (p.prayedCount || 0) + 1; p.lastPrayed = today();
      save(); render(); toast('Prayer noted.');
    },
    'prayer-answer'(d) { openDlg(answerForm(findById(S.prayers, d.id))); },
    'prayer-reopen'(d) {
      const p = findById(S.prayers, d.id);
      p.answered = false; p.answeredOn = ''; p.answerNote = '';
      save(); render();
    },
    'prayer-del'(d) {
      if (!confirm('Delete this prayer request?')) return;
      S.prayers = S.prayers.filter((x) => x.id !== d.id); save(); render();
    },

    'journal-new'() { openDlg(journalForm(null)); },
    'journal-open'(d) { openDlg(journalForm(findById(S.journal, d.id))); },
    'journal-del'(d) {
      if (!confirm('Delete this journal entry?')) return;
      S.journal = S.journal.filter((x) => x.id !== d.id); save(); closeDlg(); render();
    },
    soap() {
      const ta = $('textarea[name=body]', dlg);
      const tpl = 'Scripture (copy a verse that stood out):\n\nObservation (what does it say?):\n\nApplication (what will I do?):\n\nPrayer:\n';
      ta.value = ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n\n' + tpl : tpl;
      ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    },

    'reminder-new'() { openDlg(reminderForm(null)); },
    'reminder-edit'(d) { openDlg(reminderForm(findById(S.reminders, d.id))); },
    'reminder-del'(d) {
      if (!confirm('Delete this reminder?')) return;
      S.reminders = S.reminders.filter((x) => x.id !== d.id); save(); render();
    },
    'notif-perm'() {
      if (!('Notification' in window)) return;
      Notification.requestPermission().then(() => render());
    },

    export() {
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `daily-word-backup-${today()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    import() { $('#importFile').click(); },
    'reset-progress'() {
      if (!confirm('Clear all reading progress for this plan?')) return;
      delete S.done[S.plan.id]; viewDay = null; save(); render(); toast('Progress reset.');
    },
    wipe() {
      if (!confirm('Erase ALL data: plan progress, prayers, journal and reminders? This cannot be undone.')) return;
      S = defaults(); viewDay = null; save(); render(); toast('All data erased.');
    }
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.matches('input[type=checkbox]')) return;
    const fn = actions[el.dataset.act];
    if (fn) fn(el.dataset, el);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.entry[data-act]')) {
      e.preventDefault(); actions[e.target.dataset.act](e.target.dataset);
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('[data-act=reminder-toggle]')) {
      const r = findById(S.reminders, el.dataset.id);
      r.enabled = el.checked;
      if (r.enabled && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().then(render);
      save();
    } else if (el.name === 'plan' && el.form && el.form.dataset.form === 'plan') {
      const b = $('#planBlurb'); if (b) b.textContent = PLANS[el.value].blurb;
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'journalSearch') {
      journalQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const s = $('#journalSearch'); s.focus(); s.setSelectionRange(pos, pos);
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    const kind = form.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const f = new FormData(form);
    const id = form.dataset.id;

    if (kind === 'prayer') {
      const title = String(f.get('title')).trim();
      if (!title) return;
      const data = { title, person: String(f.get('person')).trim(), notes: String(f.get('notes')).trim() };
      if (id) Object.assign(findById(S.prayers, id), data);
      else S.prayers.push(Object.assign({ id: uid(), created: today(), ts: Date.now(), prayedCount: 0, lastPrayed: '', answered: false, answeredOn: '', answerNote: '' }, data));
      prayerFilter = 'active';
    } else if (kind === 'answer') {
      const p = findById(S.prayers, id);
      p.answered = true; p.answeredOn = today(); p.answerNote = String(f.get('note')).trim();
      prayerFilter = 'answered';
    } else if (kind === 'journal') {
      const data = {
        date: String(f.get('date')) || today(),
        passage: String(f.get('passage')).trim(),
        title: String(f.get('title')).trim(),
        body: String(f.get('body')).trim(),
        updated: Date.now()
      };
      if (!data.title && !data.body && !data.passage) { toast('Add a title or some notes first.'); return; }
      if (id) Object.assign(findById(S.journal, id), data);
      else S.journal.push(Object.assign({ id: uid() }, data));
    } else if (kind === 'reminder') {
      const days = f.getAll('day').map(Number);
      if (!days.length) { toast('Pick at least one day.'); return; }
      const data = { label: String(f.get('label')).trim(), time: String(f.get('time')), days };
      const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
      if (id) {
        const r = findById(S.reminders, id);
        if (r.time !== data.time) r.lastFired = '';
        Object.assign(r, data);
      } else {
        // If the time already passed today, wait until the next occurrence.
        S.reminders.push(Object.assign({ id: uid(), enabled: true, lastFired: minutesOf(data.time) <= nowMin ? today() : '' }, data));
      }
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().then(render);
    } else if (kind === 'plan') {
      const pid = String(f.get('plan'));
      if (!PLANS[pid]) return;
      S.plan = { id: pid, start: String(f.get('start')) || today() };
      viewDay = null;
      toast('Plan saved.');
    }
    save(); closeDlg(); render();
  });

  $('#importFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || typeof data !== 'object' || !data.plan) throw new Error('bad file');
        if (!confirm('Replace everything in the app with this backup?')) return;
        localStorage.setItem(KEY, JSON.stringify(data));
        S = load(); viewDay = null; render(); toast('Backup restored.');
      } catch (err) { toast('That file is not a valid Daily Word backup.'); }
    };
    reader.readAsText(file);
  });

  /* ---------- start ---------- */
  render();
  checkReminders();
  setInterval(checkReminders, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkReminders(); if (!dlg.open) render(); } });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
})();
