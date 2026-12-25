// BankOnMe screens: PIN lock, home (total + accounts + recent lines), account page, settings, import flow. Data lives in localStorage only.
'use strict';
const S = Saldo;
const KEY = 'bankonme';
// Default 1111: a decoy code anyone may film; no real bank code is ever typed into this app. Changeable in settings.
const pin = () => localStorage.getItem(KEY + '.pin') || '1111';
let store = load(), view = { page: 'home' }, entry = '', sheetDone = null, toastT, T, LOC, money;

// Language: the one picked in settings, else the phone's, else English. LOC keeps the phone's region (fr-BE, de-AT) for dates and money.
function setLang(l) {
  if (!I18N[l]) l = 'en';
  const phone = navigator.language || '';
  T = I18N[l]; LOC = phone.startsWith(l) ? phone : l;
  const nf = {};
  money = (c, cur = 'EUR') => (nf[cur] || (nf[cur] = new Intl.NumberFormat(LOC, { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }))).format(c / 100);
  document.documentElement.lang = l;
  document.querySelectorAll('[data-t]').forEach(e => (e.textContent = T[e.dataset.t]));
  document.querySelectorAll('[data-ta]').forEach(e => e.setAttribute('aria-label', T[e.dataset.ta]));
}
setLang(localStorage.getItem(KEY + '.lang') || (navigator.language || '').slice(0, 2));

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return S.empty();
  try { const s = JSON.parse(raw); if (s && s.accounts) return s; } catch (e) { /* kept below */ }
  localStorage.setItem(KEY + '.broken.' + Date.now(), raw); // never overwrite data we could not read
  return S.empty();
}
const save = () => localStorage.setItem(KEY, JSON.stringify(store));
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const LONG = { weekday: 'long', day: 'numeric', month: 'long' };
const day = (iso, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(iso + 'T12:00:00').toLocaleDateString(LOC, o);
const mask = id => (/^[A-Z]{2}\d{2}[A-Z0-9]{10,}$/.test(id) ? `${id.slice(0, 4)} •••• ${id.slice(-4)}` : '');
const eur = (c, cur) => `<span class="num">${esc(money(c, cur))}</span>`;
const signed = (c, cur) => `<span class="num${c > 0 ? ' pos' : ''}">${c > 0 ? '+' : ''}${esc(money(c, cur))}</span>`;
const noBal = cur => esc(money(0, cur).replace(/[\d.,]+/, '—')); // "€ —", "£—", "— €": the currency sign where the phone puts it
const accLabel = id => (mask(id) ? T.account(id.slice(-4)) : id);
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

// ---- lock ----
function lock() {
  if (sheetDone) sheetDone(null);
  entry = ''; dots();
  $('#lock').hidden = false; $('#app').innerHTML = ''; $('#dock').hidden = true;
}
window.lock = lock; // the Java side calls this when the app leaves the screen
const dots = () => document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i < entry.length));
$('#pad').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || entry.length === 4) return;
  $('#pinmsg').textContent = '';
  entry = b.dataset.k === 'del' ? entry.slice(0, -1) : entry + b.textContent;
  dots();
  if (entry.length < 4) return;
  // entry is cleared if lock() ran meanwhile (the app left the screen): then it stays locked
  if (entry === pin()) return setTimeout(() => { if (entry !== pin()) return; $('#lock').hidden = true; entry = ''; dots(); view = { page: 'home' }; bookDue(); render(); takeShared(); }, 120);
  const d = $('#dots');
  d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
  $('#pinmsg').textContent = T.wrong;
  setTimeout(() => { entry = ''; dots(); }, 300);
});

// ---- pages ----
const ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>';
const ICON_LOCK = '<svg viewBox="0 0 24 24"><path d="M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm3.1-9H8.9V6a3.1 3.1 0 0 1 6.2 0v2z"/></svg>';
const ICON_SET = '<svg viewBox="0 0 24 24" style="fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const topBar = back => `<div class="top">${back ? `<button class="iconbtn" data-go="home" aria-label="${T.back}">${ICON_BACK}</button>`
  : '<svg class="logo"><use href="#logo"/></svg>'}<span class="name">${back ? '' : 'BankOnMe'}</span>
  ${back ? '' : `<button class="iconbtn" data-go="set" aria-label="${T.settings}">${ICON_SET}</button>`}
  <button class="iconbtn" data-lock aria-label="${T.lockBtn}">${ICON_LOCK}</button></div>`;
// line = key of a line the user added: then the row is a button that offers to remove it
const txRow = (x, sub, cur, line) => `<${line ? `button class="tx" data-line="${esc(line)}"` : 'div class="tx"'}><div class="mid"><div class="t">${esc(x.text.split(' | ')[0] || T.tx)}</div>
  <div class="s">${esc(sub)}</div></div><div class="amt">${signed(x.cents, cur)}</div></${line ? 'button' : 'div'}>`;

function homePage() {
  const ids = Object.keys(store.accounts), t = S.total(store);
  const accs = ids.map(id => {
    const a = store.accounts[id], e = S.estimate(a);
    return `<button class="acc" data-acc="${esc(id)}"><span class="av">${esc((a.name.trim()[0] || '?').toUpperCase())}</span>
      <span class="mid"><div class="t">${esc(a.name)}</div><div class="s">${esc(mask(id) || (e ? T.upto(day(e.asOf)) : ''))}</div></span>
      ${e ? `<span class="amt">${eur(e.cents, a.cur)}</span>` : `<span class="need">${esc(T.needStart)}</span>`}</button>`;
  }).join('');
  const recent = ids.flatMap(id => Object.values(store.accounts[id].txs).map(x => ({ ...x, acc: store.accounts[id].name, cur: store.accounts[id].cur }))).sort(byDate).slice(0, 12);
  return `<div class="band">${topBar(false)}
    <div class="label">${esc(T.total)}</div>
    <div class="big">${t ? Object.entries(t.sums).map(([c, v]) => eur(v, c)).join('<br>') : noBal()}</div>
    <div class="asof">${esc(t ? T.updated(day(t.asOf, LONG)) : ids.length ? T.setStart : T.firstCsv)}</div>
    ${t && t.missing ? `<span class="pill">${esc(T.missing(t.missing))}</span>` : ''}
  </div><main>
    <div class="card"><h2>${esc(T.mine)}</h2>${accs || `<div class="empty">${T.none}</div>`}</div>
    ${recent.length ? `<div class="card"><h2>${esc(T.recent)}</h2>${recent.map(x => txRow(x, `${x.acc} · ${day(x.date)}`, x.cur)).join('')}</div>` : ''}
    <div class="note">${esc(T.note)}</div>
  </main>`;
}

function accountPage(id) {
  const a = store.accounts[id], e = S.estimate(a);
  let last = '', rows = '';
  for (const [k, x] of Object.entries(a.txs).sort((p, q) => byDate(p[1], q[1]))) {
    if (x.date !== last) { rows += `<div class="day">${esc(day(x.date, { ...LONG, year: 'numeric' }))}</div>`; last = x.date; }
    rows += txRow(x, x.text.split(' | ').slice(1).join(' · '), a.cur, (x.at || x.monthly) && k);
  }
  const plans = Object.entries(a.monthly || {}).map(([k, x]) => txRow(x, T.nextOn(day(x.next)), a.cur, k)).join('');
  return `<div class="band">${topBar(true)}
    <div class="label">${esc(a.name)}${mask(id) ? ' · ' + esc(mask(id)) : ''}</div>
    <div class="big">${e ? eur(e.cents, a.cur) : noBal(a.cur)}</div>
    <div class="asof">${esc(e ? T.estUpto(day(e.asOf, LONG), money(a.anchor.cents, a.cur), day(a.anchor.date)) : T.noStart)}</div>
    <div class="chips"><button class="chip" data-act="line">${esc(T.adjust)}</button><button class="chip" data-act="monthly">${esc(T.monthly)}</button>
      <button class="chip" data-act="start">${esc(T.start)}</button><button class="chip" data-act="name">${esc(T.rename)}</button>
      <button class="chip" data-act="del">${esc(T.del)}</button></div>
  </div><main>${plans ? `<div class="card"><h2>${esc(T.monthly)}</h2>${plans}</div>` : ''}
    <div class="card">${rows || `<div class="empty">${esc(T.noTx)}</div>`}</div></main>`;
}

function setPage() {
  return `<div class="band">${topBar(true)}<div class="label">${esc(T.settings)}</div></div><main><div class="card">
    <button class="acc" data-act="pin"><span class="mid"><div class="t">${esc(T.changeCode)}</div>
      <div class="s">${esc(localStorage.getItem(KEY + '.pin') ? T.ownCode : T.defaultCode)}</div></span></button>
    <button class="acc" data-act="lang"><span class="mid"><div class="t">${esc(T.language)}</div><div class="s">${esc(T.name)}</div></span></button></div></main>`;
}

function render() {
  if (!$('#lock').hidden) return; // a flow the lock cut short must not draw the page again behind the lock screen
  if (view.page === 'acc' && !store.accounts[view.id]) view = { page: 'home' };
  $('#dock').hidden = view.page !== 'home';
  $('#app').innerHTML = view.page === 'acc' ? accountPage(view.id) : view.page === 'set' ? setPage() : homePage();
}

$('#app').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b || held) return;
  if (b.dataset.acc) { view = { page: 'acc', id: b.dataset.acc }; render(); scrollTo(0, 0); }
  else if (b.dataset.go) { view = { page: b.dataset.go }; render(); scrollTo(0, 0); }
  else if ('lock' in b.dataset) lock();
  else if (b.dataset.act === 'pin') { await askPin(); render(); }
  else if (b.dataset.act === 'lang') { await askLang(); render(); }
  else if (b.dataset.act === 'start') { await askStart(view.id); render(); }
  else if (b.dataset.act === 'line') { await askLine(view.id); render(); }
  else if (b.dataset.act === 'monthly') { await askMonthly(view.id); render(); }
  else if (b.dataset.line) { await removeLine(view.id, b.dataset.line); render(); }
  else if (b.dataset.act === 'name') { await askName(view.id, /* isNew = */ false); render(); }
  else if (b.dataset.act === 'del') await removeAcc(view.id);
});

// hold an account on the home page to remove it; `held` swallows the click some WebViews still send on release
let holdT, held = false;
$('#app').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-acc]');
  held = false;
  if (b) holdT = setTimeout(() => { held = true; removeAcc(b.dataset.acc); }, 600);
});
for (const ev of ['pointerup', 'pointercancel']) $('#app').addEventListener(ev, () => clearTimeout(holdT));
$('#app').addEventListener('contextmenu', e => { if (e.target.closest('[data-acc]')) e.preventDefault(); });

async function removeAcc(id) {
  if (await confirmDelete(id)) { delete store.accounts[id]; save(); }
  held = false;
  render();
}

// Android back: close a sheet, leave an account or settings page; false = let the app close.
window.back = () => {
  if (sheetDone) { sheetDone(null); return true; }
  if ($('#lock').hidden && view.page !== 'home') { view = { page: 'home' }; render(); return true; }
  return false;
};

// ---- sheets: a bottom panel that resolves to {value, form}, or null when closed ----
function sheet(html, buttons) {
  if (sheetDone) sheetDone(null);
  // Locked in the middle of a flow (an import asks several things): the rest asks nothing, it would show on top of the lock screen.
  if (!$('#lock').hidden) return Promise.resolve(null);
  const box = $('#sheet');
  box.innerHTML = html + `<div class="err"></div><div class="btns">${buttons.map((b, i) =>
    `<button type="button" data-i="${i}" class="${b.cls || ''}">${esc(b.label)}</button>`).join('')}</div>`;
  $('#veil').hidden = false;
  return new Promise(res => {
    sheetDone = v => { sheetDone = null; $('#veil').hidden = true; box.onclick = null; res(v); };
    box.onclick = e => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      const btn = buttons[+b.dataset.i], form = {};
      box.querySelectorAll('input').forEach(i => { if (i.type !== 'radio' || i.checked) form[i.name] = i.value; });
      const err = btn.check && btn.check(form);
      if (err) { box.querySelector('.err').textContent = err; return; }
      sheetDone({ value: btn.value, form });
    };
  });
}
$('#veil').addEventListener('click', e => { if (e.target.id === 'veil' && sheetDone) sheetDone(null); });

async function askStart(id) {
  const a = store.accounts[id];
  const ex = new Intl.NumberFormat(LOC, { minimumFractionDigits: 2 }).format(1234.56);
  const r = await sheet(`<h3>${esc(T.startTitle(a.name))}</h3><p>${esc(T.startHelp)}</p>
    <label>${esc(T.bal)}</label><input type="text" name="amt" inputmode="decimal" placeholder="${esc(ex)}" autocomplete="off">
    <label>${esc(T.endOf)}</label><input type="date" name="date" value="${today()}">`,
  [{ label: T.later, value: 0 }, { label: T.save, value: 1, cls: 'main',
    check: f => (Number.isNaN(S.parseTyped(f.amt)) ? T.needAmount(ex) : !S.parseDate(f.date) ? T.needDate : null) }]);
  if (r && r.value) { S.setStart(a, S.parseTyped(r.form.amt), S.parseDate(r.form.date)); save(); }
}

const radio = (name, v, text, on) => `<label class="opt"><input type="radio" name="${name}" value="${esc(v)}"${on ? ' checked' : ''}>${esc(text)}</label>`;

// A line typed on the account page (Amount +/−), or a ticket: `got` = what was read off the photo, and the sheet asks which account paid.
async function askLine(id, got) {
  const ids = id ? [id] : Object.keys(store.accounts), two = { minimumFractionDigits: 2 };
  const ex = new Intl.NumberFormat(LOC, two).format(12.5);
  const fmt = c => new Intl.NumberFormat(LOC, two).format(c / 100);
  const shown = sheet(`<h3>${esc(id ? T.adjTitle(store.accounts[id].name) : T.paidFrom)}</h3>
    ${got ? `<p>${esc(got.cents > 0 ? T.ticketRead : T.ticketNone)}</p>` : ''}
    ${id ? radio('dir', 'out', T.out, /* on = */ true) + radio('dir', 'in', T.in) : ids.map((k, i) => radio('acc', k, store.accounts[k].name, !i)).join('')}
    <label>${esc(T.amt)}</label><input type="text" name="amt" inputmode="decimal" placeholder="${esc(ex)}" autocomplete="off"
      value="${got && got.cents > 0 ? esc(fmt(got.cents)) : ''}">
    ${got && got.amounts.length > 1 ? `<div class="chips">${got.amounts.map(c => `<button type="button" class="chip" data-amt="${esc(fmt(c))}">${esc(fmt(c))}</button>`).join('')}</div>` : ''}
    <label>${esc(T.what)}</label><input type="text" name="text" maxlength="40" autocomplete="off" value="${esc(got ? got.shop : '')}">
    <label>${esc(T.date)}</label><input type="date" name="date" value="${today()}">`,
  [{ label: T.cancel, value: 0 }, { label: id ? T.save : T.subtract, value: 1, cls: 'main',
    check: f => (!(Math.abs(S.parseTyped(f.amt)) > 0) ? T.needAmount(ex) : !S.parseDate(f.date) ? T.needDate : null) }]);
  document.querySelectorAll('#sheet [data-amt]').forEach(b => { b.onclick = () => { $('#sheet [name=amt]').value = b.dataset.amt; }; });
  const r = await shown;
  if (!r || !r.value) return;
  const c = Math.abs(S.parseTyped(r.form.amt));
  S.addLine(store.accounts[id || r.form.acc], r.form.dir === 'in' ? c : -c, S.parseDate(r.form.date), r.form.text.trim() || (got ? T.ticketBtn : T.handBtn));
  save();
}

// A bill or income on the same day every month (Every month): booked by itself from that day on, see bookMonthly.
async function askMonthly(id) {
  const a = store.accounts[id], ex = new Intl.NumberFormat(LOC, { minimumFractionDigits: 2 }).format(12.5);
  const r = await sheet(`<h3>${esc(T.monthlyTitle(a.name))}</h3><p>${esc(T.monthlyHelp)}</p>
    ${radio('dir', 'out', T.bill, /* on = */ true) + radio('dir', 'in', T.income)}
    <label>${esc(T.amt)}</label><input type="text" name="amt" inputmode="decimal" placeholder="${esc(ex)}" autocomplete="off">
    <label>${esc(T.what)}</label><input type="text" name="text" maxlength="40" autocomplete="off">
    <label>${esc(T.dayOf)}</label><input type="text" name="day" inputmode="numeric" maxlength="2" autocomplete="off" value="${+today().slice(8)}">`,
  [{ label: T.cancel, value: 0 }, { label: T.save, value: 1, cls: 'main',
    check: f => (!(Math.abs(S.parseTyped(f.amt)) > 0) ? T.needAmount(ex) : !/^([1-9]|0[1-9]|[12]\d|3[01])$/.test(f.day.trim()) ? T.needDay : null) }]);
  if (!r || !r.value) return;
  const c = Math.abs(S.parseTyped(r.form.amt));
  S.addMonthly(a, r.form.dir === 'in' ? c : -c, +r.form.day, r.form.text.trim() || T.monthly, today());
  S.bookMonthly(a, today());
  save();
}
// Books the monthly lines that came due since the app was last opened.
function bookDue() {
  let n = 0;
  for (const a of Object.values(store.accounts)) n += S.bookMonthly(a, today());
  if (n) save();
}

// A typed or monthly line on the account page, or a monthly bill/income itself (`key` in acc.monthly): stopping it keeps the booked lines.
async function removeLine(id, key) {
  const a = store.accounts[id], plan = a.monthly && a.monthly[key], x = plan || a.txs[key];
  const r = await sheet(`<h3>${esc(plan ? T.stopMonthly : T.delLine)}</h3><p>${esc(`${x.text} · ${plan ? T.nextOn(day(x.next)) : day(x.date)} · ${money(x.cents, a.cur)}`)}</p>`,
  [{ label: T.cancel, value: 0 }, { label: plan ? T.stopBtn : T.del, value: 1, cls: 'danger' }]);
  if (r && r.value) { delete (plan ? a.monthly : a.txs)[key]; save(); }
}

async function askPin() {
  const code = (name, label) => `<label>${esc(label)}</label><input type="password" name="${name}" inputmode="numeric" maxlength="4" autocomplete="off">`;
  const r = await sheet(`<h3>${esc(T.changeCode)}</h3><p>${esc(T.codeHelp)}</p>
    ${code('old', T.curCode)}${code('new', T.newCode)}${code('again', T.newCode2)}`,
  [{ label: T.cancel, value: 0 }, { label: T.save, value: 1, cls: 'main',
    check: f => (f.old !== pin() ? T.badCur : !/^\d{4}$/.test(f.new) ? T.four : f.new !== f.again ? T.differ : null) }]);
  if (r && r.value) { localStorage.setItem(KEY + '.pin', r.form.new); toast(T.codeChanged); }
}

async function askLang() {
  const r = await sheet(`<h3>${esc(T.language)}</h3>${Object.keys(I18N).map(l =>
    `<label class="opt"><input type="radio" name="lang" value="${l}"${I18N[l] === T ? ' checked' : ''}>${esc(I18N[l].name)}</label>`).join('')}`,
  [{ label: T.cancel, value: 0 }, { label: T.save, value: 1, cls: 'main' }]);
  if (r && r.value) { localStorage.setItem(KEY + '.lang', r.form.lang); setLang(r.form.lang); }
}

async function askName(id, isNew) {
  const a = store.accounts[id];
  const r = await sheet(`<h3>${esc(isNew ? T.newAcc : T.rename)}</h3>${isNew ? `<p>${esc(T.nameIt(mask(id) || id))}</p>` : ''}
    <label>${esc(T.nameLbl)}</label><input type="text" name="name" value="${esc(a.name)}" maxlength="30" autocomplete="off">`,
  [{ label: T.save, value: 1, cls: 'main', check: f => (f.name.trim() ? null : T.needName) }]);
  if (r) { a.name = r.form.name.trim(); save(); }
}

async function pickAccount(fileName, cur) {
  const ids = Object.keys(store.accounts).filter(id => S.currency(store.accounts[id]) === cur); // a pound file never goes into a euro account
  const r = await sheet(`<h3>${esc(T.which)}</h3><p>${esc(T.noAccNr(fileName))}</p>
    ${ids.map((id, i) => `<label class="opt"><input type="radio" name="acc" value="${esc(id)}"${i ? '' : ' checked'}>${esc(store.accounts[id].name)}</label>`).join('')}
    <label class="opt"><input type="radio" name="acc" value=""${ids.length ? '' : ' checked'}>${esc(T.newAcc)}</label>
    <input type="text" name="name" placeholder="${esc(T.newAccName)}" autocomplete="off">`,
  [{ label: T.skip, value: 0 }, { label: T.import, value: 1, cls: 'main',
    check: f => (f.acc || f.name.trim() ? null : T.needNewName) }]);
  if (!r || !r.value) return null;
  return r.form.acc ? { id: r.form.acc } : { id: 'r' + Date.now(), name: r.form.name.trim() };
}

async function confirmDelete(id) {
  const r = await sheet(`<h3>${esc(T.delTitle(store.accounts[id].name))}</h3><p>${esc(T.delHelp)}</p>`,
  [{ label: T.cancel, value: 0 }, { label: T.del, value: 1, cls: 'danger' }]);
  return !!(r && r.value);
}

function toast(s) {
  const t = $('#toast');
  t.textContent = s; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 4000);
}

// ---- import ----
async function importFiles(files) {
  const msgs = [];
  for (const file of files) {
    let f;
    try { f = S.parse(S.decode(new Uint8Array(await file.arrayBuffer()))); } catch (err) {
      const say = T['err_' + err.code]; // core errors carry a code + args; anything else shows its own message
      await sheet(`<h3>${esc(T.notRead(file.name))}</h3><p>${esc(say ? say(...err.args) : err.message)}</p>`, [{ label: 'OK', value: 1, cls: 'main' }]);
      continue;
    }
    if (!f.parts.length) msgs.push(T.noLines(file.name));
    for (const part of f.parts) {
      let id = S.idFor(store, part.account, part.cur), name;
      if (!id) { const r = await pickAccount(file.name, part.cur); if (!r) continue; ({ id, name } = r); }
      const isNew = !store.accounts[id], n = S.add(store, part, id, name || accLabel(id));
      save();
      render(); // the page behind the next question shows the new account
      if (isNew && !name) await askName(id, /* isNew = */ true);
      if (!store.accounts[id].anchor) await askStart(id);
      msgs.push(T.added(store.accounts[id].name, n));
    }
  }
  view = { page: 'home' };
  render();
  // the exports hold the whole history in plain text, open to anyone or any app with file access: remind after every import
  if (msgs.length) await sheet(`<h3>${esc(msgs.join(' · '))}</h3><p>${esc(T.delCsv)}</p>`, [{ label: 'OK', value: 1, cls: 'main' }]);
}
$('#importbtn').addEventListener('click', () => $('#file').click());

// An account with no CSV at all: a name and the balance read in the bank app. Later CSVs without an account number can still go into it.
$('#handbtn').addEventListener('click', async () => {
  const ex = new Intl.NumberFormat(LOC, { minimumFractionDigits: 2 }).format(1234.56);
  const r = await sheet(`<h3>${esc(T.handTitle)}</h3><p>${esc(T.handHelp)}</p>
    <label>${esc(T.nameLbl)}</label><input type="text" name="name" maxlength="30" autocomplete="off">
    <label>${esc(T.bal)}</label><input type="text" name="amt" inputmode="decimal" placeholder="${esc(ex)}" autocomplete="off">
    ${['EUR', 'GBP'].map((c, i) => `<label class="opt"><input type="radio" name="cur" value="${c}"${i ? '' : ' checked'}>${esc(money(0, c).replace(/[\d.,\s]+/g, ''))} ${c}</label>`).join('')}
    <label>${esc(T.endOf)}</label><input type="date" name="date" value="${today()}">`,
  [{ label: T.cancel, value: 0 }, { label: T.save, value: 1, cls: 'main', check: f => (!f.name.trim() ? T.needName
    : Number.isNaN(S.parseTyped(f.amt)) ? T.needAmount(ex) : !S.parseDate(f.date) ? T.needDate : null) }]);
  if (!r || !r.value) return;
  const a = store.accounts['h' + Date.now()] = { name: r.form.name.trim(), cur: r.form.cur, anchor: null, txs: {} };
  S.setStart(a, S.parseTyped(r.form.amt), S.parseDate(r.form.date));
  save(); render();
});
// Ticket: the phone's own camera app takes the photo (so BankOnMe needs no camera permission), Tesseract reads it here on the phone,
// then the sheet shows the total and asks which account paid.
$('#ticketbtn').addEventListener('click', () => (Object.keys(store.accounts).length ? $('#shot').click() : toast(T.noAccYet)));
$('#shot').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || !$('#lock').hidden) return;
  toast(T.reading);
  await new Promise(r => setTimeout(r, 60)); // let the toast show: reading blocks the page for a few seconds
  let got = { cents: NaN, shop: '', amounts: [] };
  try {
    const text = await readTicket(file);
    got = { cents: S.ticketTotal(text), amounts: S.ticketAmounts(text).slice(0, 6), shop: (text.split('\n').map(l => l.trim()).find(l => /\p{L}{3}/u.test(l)) || '').slice(0, 40) };
  } catch (err) {
    console.warn('ticket not read:', err); // the sheet asks to type the amount; logcat tells a broken reader from a blurry photo
  }
  $('#toast').hidden = true;
  await askLine(null, got);
  render();
});

// Tesseract (assets/ocr, 7 MB) loads on the first ticket only. Script tags, since fetch() cannot read file:///android_asset.
let ocr = null;
const script = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: no })));
async function readTicket(file) {
  ocr = ocr || (async () => {
    await script('ocr/eng.js');
    await script('ocr/tesseract-core.js');
    const M = await TesseractCore(), gz = Uint8Array.from(atob(OCR_ENG), c => c.charCodeAt(0));
    M.FS.writeFile('/eng.traineddata', new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
    const api = new M.TessBaseAPI();
    if (api.Init(null, 'eng', 1)) throw new Error('OCR init failed');
    return { M, api };
  })().catch(err => { ocr = null; throw err; });
  const { M, api } = await ocr;
  const read = async c => {
    M.FS.writeFile('/input', new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer()));
    api.SetImageFile(1, 0);
    api.Recognize(null);
    return api.GetUTF8Text();
  };
  const draw = (sx, sy, sw, sh, k) => { // part of the photo, scaled by k, on a new canvas
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(sw * k), height: Math.round(sh * k) });
    c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  };
  const bmp = await createImageBitmap(file), W = bmp.width, H = bmp.height; // comes upright (EXIF): checked in Chrome 159
  try {
    // A whole receipt is small in the photo and the table around it throws Tesseract off. So find the paper in a 300 px grey copy,
    // read only that, enlarged to about 1400 px wide, with the table painted white.
    const s = 300 / Math.max(W, H), d = draw(0, 0, W, H, s), px = d.getContext('2d').getImageData(0, 0, d.width, d.height).data;
    const b = S.paperBox(new Uint8Array(d.width * d.height).map((_, i) => (px[4 * i] * 77 + px[4 * i + 1] * 150 + px[4 * i + 2] * 29) >> 8), d.width, d.height);
    let text = '';
    if (b) {
      const k = Math.min(1400 * s / b.w, 3000 * s / Math.max(b.w, b.h), 4), u = k / s, c = draw(b.x / s, b.y / s, b.w / s, b.h / s, k), x = c.getContext('2d');
      x.fillStyle = '#fff';
      b.rows.forEach(([l, r], i) => { x.fillRect(0, i * u, l * u, u + 1); x.fillRect((r + 1) * u, i * u, c.width, u + 1); });
      text = await read(c);
    }
    // No paper found (a close-up), or no total or card line on it: read the whole photo too, 2000 px on the long side.
    if (!(S.ticketTotal(text, /* sure = */ true) > 0)) text += '\n' + await read(draw(0, 0, W, H, Math.min(1, 2000 / Math.max(W, H))));
    return text;
  } finally { bmp.close(); }
}
// Files shared from another app (Main.take reads them, base64): they wait for the code, then the user says yes or no.
let incoming = null;
window.shared = list => { incoming = list; if ($('#lock').hidden) takeShared(); };
async function takeShared() {
  const list = incoming;
  incoming = null;
  if (!list) return;
  const r = await sheet(`<h3>${esc(T.shareAsk(list.length))}</h3><p>${esc(list.map(f => f.name).join(', '))}</p>`,
  [{ label: T.cancel, value: 0 }, { label: T.import, value: 1, cls: 'main' }]);
  if (!r || !r.value) return;
  for (const f of list.filter(f => !f.data)) await sheet(`<h3>${esc(T.notRead(f.name))}</h3><p>${esc(T.shareErr)}</p>`, [{ label: 'OK', value: 1, cls: 'main' }]);
  await importFiles(list.filter(f => f.data).map(f => new File([Uint8Array.from(atob(f.data), c => c.charCodeAt(0))], f.name)));
}
$('#file').addEventListener('change', e => { const files = [...e.target.files]; e.target.value = ''; importFiles(files); });

lock();
