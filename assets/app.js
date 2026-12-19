// BankOnMe screens: PIN lock, home (total + accounts + recent lines), account page, settings, import flow. Data lives in localStorage only.
'use strict';
const S = Saldo;
const KEY = 'bankonme';
// Default 1111: a decoy code anyone may film; no real bank code is ever typed into this app. Changeable in settings.
const pin = () => localStorage.getItem(KEY + '.pin') || '1111';
let store = load(), view = { page: 'home' }, entry = '', sheetDone = null, toastT;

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
const day = (iso, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(iso + 'T12:00:00').toLocaleDateString('nl-BE', o);
const mask = id => (/^[A-Z]{2}\d{2}[A-Z0-9]{10,}$/.test(id) ? `${id.slice(0, 4)} •••• ${id.slice(-4)}` : '');
const eur = c => `<span class="num">${esc(S.euro(c))}</span>`;
const signed = c => `<span class="num${c > 0 ? ' pos' : ''}">${c > 0 ? '+' : ''}${esc(S.euro(c))}</span>`;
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
  if (entry === pin()) return setTimeout(() => { $('#lock').hidden = true; entry = ''; dots(); view = { page: 'home' }; render(); }, 120);
  const d = $('#dots');
  d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
  $('#pinmsg').textContent = 'Foute code';
  setTimeout(() => { entry = ''; dots(); }, 300);
});

// ---- pages ----
const ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>';
const ICON_LOCK = '<svg viewBox="0 0 24 24"><path d="M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm3.1-9H8.9V6a3.1 3.1 0 0 1 6.2 0v2z"/></svg>';
const ICON_SET = '<svg viewBox="0 0 24 24" style="fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const topBar = back => `<div class="top">${back ? `<button class="iconbtn" data-go="home" aria-label="Terug">${ICON_BACK}</button>`
  : '<svg class="logo"><use href="#logo"/></svg>'}<span class="name">${back ? '' : 'BankOnMe'}</span>
  ${back ? '' : `<button class="iconbtn" data-go="set" aria-label="Instellingen">${ICON_SET}</button>`}
  <button class="iconbtn" data-lock aria-label="Vergrendelen">${ICON_LOCK}</button></div>`;
const txRow = (x, sub) => `<div class="tx"><div class="mid"><div class="t">${esc(x.text.split(' | ')[0] || 'Verrichting')}</div>
  <div class="s">${esc(sub)}</div></div><div class="amt">${signed(x.cents)}</div></div>`;

function homePage() {
  const ids = Object.keys(store.accounts), t = S.total(store);
  const accs = ids.map(id => {
    const a = store.accounts[id], e = S.estimate(a);
    return `<button class="acc" data-acc="${esc(id)}"><span class="av">${esc((a.name.trim()[0] || '?').toUpperCase())}</span>
      <span class="mid"><div class="t">${esc(a.name)}</div><div class="s">${esc(mask(id) || (e ? 't.e.m. ' + day(e.asOf) : ''))}</div></span>
      ${e ? `<span class="amt">${eur(e.cents)}</span>` : '<span class="need">Startsaldo nodig</span>'}</button>`;
  }).join('');
  const recent = ids.flatMap(id => Object.values(store.accounts[id].txs).map(x => ({ ...x, acc: store.accounts[id].name }))).sort(byDate).slice(0, 12);
  return `<div class="band">${topBar(false)}
    <div class="label">Totaal geschat saldo</div>
    <div class="big">${t ? eur(t.cents) : '€ —'}</div>
    <div class="asof">${t ? 'Bijgewerkt t.e.m. ' + esc(day(t.asOf, LONG)) : ids.length ? 'Stel een startsaldo in' : 'Importeer je eerste CSV'}</div>
    ${t && t.missing ? `<span class="pill">${t.missing} rekening${t.missing > 1 ? 'en' : ''} zonder startsaldo niet meegeteld</span>` : ''}
  </div><main>
    <div class="card"><h2>Mijn rekeningen</h2>${accs || '<div class="empty">Nog geen rekeningen.<br>Exporteer thuis een CSV uit je bank-app en importeer die hier.</div>'}</div>
    ${recent.length ? `<div class="card"><h2>Recente verrichtingen</h2>${recent.map(x => txRow(x, `${x.acc} · ${day(x.date)}`)).join('')}</div>` : ''}
    <div class="note">Geschat saldo: alles tot je laatste import. BankOnMe heeft geen verbinding met je bank.</div>
  </main>`;
}

function accountPage(id) {
  const a = store.accounts[id], e = S.estimate(a);
  let last = '', rows = '';
  for (const x of Object.values(a.txs).sort(byDate)) {
    if (x.date !== last) { rows += `<div class="day">${esc(day(x.date, { ...LONG, year: 'numeric' }))}</div>`; last = x.date; }
    rows += txRow(x, x.text.split(' | ').slice(1).join(' · '));
  }
  return `<div class="band">${topBar(true)}
    <div class="label">${esc(a.name)}${mask(id) ? ' · ' + esc(mask(id)) : ''}</div>
    <div class="big">${e ? eur(e.cents) : '€ —'}</div>
    <div class="asof">${e ? `Geschat t.e.m. ${esc(day(e.asOf, LONG))} · basis ${esc(S.euro(a.anchor.cents))} op ${esc(day(a.anchor.date))}` : 'Nog geen startsaldo'}</div>
    <div class="chips"><button class="chip" data-act="start">Startsaldo</button><button class="chip" data-act="name">Naam wijzigen</button>
      <button class="chip" data-act="del">Verwijderen</button></div>
  </div><main><div class="card">${rows || '<div class="empty">Geen verrichtingen</div>'}</div></main>`;
}

function setPage() {
  return `<div class="band">${topBar(true)}<div class="label">Instellingen</div></div><main><div class="card">
    <button class="acc" data-act="pin"><span class="mid"><div class="t">Code wijzigen</div>
      <div class="s">${localStorage.getItem(KEY + '.pin') ? 'Je eigen code is ingesteld' : 'Nu de standaardcode 1111'}</div></span></button></div></main>`;
}

function render() {
  if (view.page === 'acc' && !store.accounts[view.id]) view = { page: 'home' };
  $('#dock').hidden = view.page !== 'home';
  $('#app').innerHTML = view.page === 'acc' ? accountPage(view.id) : view.page === 'set' ? setPage() : homePage();
}

$('#app').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.acc) { view = { page: 'acc', id: b.dataset.acc }; render(); scrollTo(0, 0); }
  else if (b.dataset.go) { view = { page: b.dataset.go }; render(); scrollTo(0, 0); }
  else if ('lock' in b.dataset) lock();
  else if (b.dataset.act === 'pin') { await askPin(); render(); }
  else if (b.dataset.act === 'start') { await askStart(view.id); render(); }
  else if (b.dataset.act === 'name') { await askName(view.id, false); render(); }
  else if (b.dataset.act === 'del' && await confirmDelete(view.id)) { delete store.accounts[view.id]; save(); render(); }
});

// Android back: close a sheet, leave an account or settings page; false = let the app close.
window.back = () => {
  if (sheetDone) { sheetDone(null); return true; }
  if ($('#lock').hidden && view.page !== 'home') { view = { page: 'home' }; render(); return true; }
  return false;
};

// ---- sheets: a bottom panel that resolves to {value, form}, or null when closed ----
function sheet(html, buttons) {
  if (sheetDone) sheetDone(null);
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
  const r = await sheet(`<h3>Startsaldo ${esc(a.name)}</h3>
    <p>Lees thuis het geboekte saldo af in je bank-app (niet het beschikbare saldo). BankOnMe telt alles wat daarna geboekt wordt erbij.</p>
    <label>Saldo in euro</label><input type="text" name="amt" inputmode="decimal" placeholder="1.234,56" autocomplete="off">
    <label>Op het einde van</label><input type="date" name="date" value="${today()}">`,
  [{ label: 'Later', value: 0 }, { label: 'Opslaan', value: 1, cls: 'main',
    check: f => (Number.isNaN(S.parseTyped(f.amt)) ? 'Vul een bedrag in, bv. 1234,56' : !S.parseDate(f.date) ? 'Kies een datum' : null) }]);
  if (r && r.value) { S.setStart(a, S.parseTyped(r.form.amt), S.parseDate(r.form.date)); save(); }
}

async function askPin() {
  const code = (name, label) => `<label>${label}</label><input type="password" name="${name}" inputmode="numeric" maxlength="4" autocomplete="off">`;
  const r = await sheet(`<h3>Code wijzigen</h3>
    <p>Kies 4 cijfers. Gebruik nooit de code van je bankkaart of bank-app: deze code mag iedereen zien. Vergeet je ze, dan opent de app pas weer na het wissen van haar gegevens in de Android-instellingen.</p>
    ${code('old', 'Huidige code')}${code('new', 'Nieuwe code')}${code('again', 'Nieuwe code nog eens')}`,
  [{ label: 'Annuleren', value: 0 }, { label: 'Opslaan', value: 1, cls: 'main',
    check: f => (f.old !== pin() ? 'De huidige code klopt niet' : !/^\d{4}$/.test(f.new) ? 'De nieuwe code moet 4 cijfers zijn'
      : f.new !== f.again ? 'De nieuwe codes zijn niet gelijk' : null) }]);
  if (r && r.value) { localStorage.setItem(KEY + '.pin', r.form.new); toast('Code gewijzigd'); }
}

async function askName(id, isNew) {
  const a = store.accounts[id];
  const r = await sheet(`<h3>${isNew ? 'Nieuwe rekening' : 'Naam wijzigen'}</h3>${isNew ? `<p>${esc(mask(id) || id)}: geef ze een naam, bv. je bank.</p>` : ''}
    <label>Naam</label><input type="text" name="name" value="${esc(a.name)}" maxlength="30" autocomplete="off">`,
  [{ label: 'Opslaan', value: 1, cls: 'main', check: f => (f.name.trim() ? null : 'Vul een naam in') }]);
  if (r) { a.name = r.form.name.trim(); save(); }
}

async function pickAccount(fileName) {
  const ids = Object.keys(store.accounts);
  const r = await sheet(`<h3>Welke rekening?</h3><p>${esc(fileName)} vermeldt geen rekeningnummer.</p>
    ${ids.map((id, i) => `<label class="opt"><input type="radio" name="acc" value="${esc(id)}"${i ? '' : ' checked'}>${esc(store.accounts[id].name)}</label>`).join('')}
    <label class="opt"><input type="radio" name="acc" value=""${ids.length ? '' : ' checked'}>Nieuwe rekening</label>
    <input type="text" name="name" placeholder="Naam nieuwe rekening" autocomplete="off">`,
  [{ label: 'Overslaan', value: 0 }, { label: 'Importeren', value: 1, cls: 'main',
    check: f => (f.acc || f.name.trim() ? null : 'Vul een naam in voor de nieuwe rekening') }]);
  if (!r || !r.value) return null;
  return r.form.acc ? { id: r.form.acc } : { id: 'r' + Date.now(), name: r.form.name.trim() };
}

async function confirmDelete(id) {
  const r = await sheet(`<h3>${esc(store.accounts[id].name)} verwijderen?</h3>
    <p>Alle verrichtingen en het startsaldo van deze rekening worden van deze telefoon gewist.</p>`,
  [{ label: 'Annuleren', value: 0 }, { label: 'Verwijderen', value: 1, cls: 'danger' }]);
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
      await sheet(`<h3>${esc(file.name)} niet ingelezen</h3><p>${esc(err.message)}</p>`, [{ label: 'OK', value: 1, cls: 'main' }]);
      continue;
    }
    if (!f.parts.length) msgs.push(`${file.name}: geen verrichtingen`);
    for (const part of f.parts) {
      let id = part.account, name;
      if (!id) { const r = await pickAccount(file.name); if (!r) continue; ({ id, name } = r); }
      const isNew = !store.accounts[id], n = S.add(store, part, id, name);
      save();
      if ($('#lock').hidden) render(); // the page behind the next question shows the new account
      if (isNew && !name) await askName(id, true);
      if (!store.accounts[id].anchor) await askStart(id);
      msgs.push(`${store.accounts[id].name}: ${n} nieuw`);
    }
  }
  if ($('#lock').hidden) { view = { page: 'home' }; render(); }
  if (msgs.length) toast(msgs.join(' · '));
}
$('#importbtn').addEventListener('click', () => $('#file').click());
$('#file').addEventListener('change', e => { const files = [...e.target.files]; e.target.value = ''; importFiles(files); });

lock();
