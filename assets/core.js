// BankOnMe core: reads bank CSV exports and estimates the balance of every account in them. Runs in the app's WebView and in node (tests).
// Money is kept in integer cents, each account in its own currency. Nothing here talks to the network.
'use strict';

// Header names per role, unaccented, lower case, no trailing ":" or currency like "(EUR)", best first. Checked against made-up files
// in the layouts of: BE KBC, Belfius, BNP Paribas Fortis, ING, Argenta, Crelan; NL ING; DE Sparkasse, DKB, ING, N26, Commerzbank,
// Deutsche Bank/Postbank, Volksbank; AT Erste/George; FR Société Générale, La Banque Postale, BoursoBank, Crédit Mutuel, BNP Paribas;
// ES imagin; UK Barclays, Lloyds, NatWest/RBS, Monzo, Starling, Nationwide; IE AIB, Bank of Ireland; Revolut, Wise. Also the older
// DKB export, N26's 2019-21 English and German exports and Nationwide's card export.
// Any bank whose header uses these words works the same way.
// Not here on purpose: a bare "iban" or "account number" (DKB, N26 and Volksbank use them for the other party), "reference" as an
// id (Starling's is the payment text, so it is not unique), "umsatz" (old Volksbank files: unsigned amounts with an unnamed S/H column).
const NAMES = {
  date: ['boekingsdatum', 'boekdatum', 'uitvoeringsdatum', 'datum', 'buchungstag', 'buchungsdatum', 'buchung', 'valutadatum',
    'datum v. verrichting', 'transactiedatum', 'verrichtingsdatum', 'datum verrichting', 'date de comptabilisation', "date d'execution",
    "date de l'operation", 'date operation', 'dateop', 'date', 'date valeur', 'completed date', 'booking date', 'transaction date',
    'posted transactions date', 'value date', 'fecha operacion', 'fecha contable', 'f. operativa', 'fecha', 'fecha valor', 'f. valor'],
  amount: ['bedrag', 'bedrag v/d verrichting', 'transactiebedrag', 'montant', "montant de l'operation", 'montant operation', 'amount',
    'betrag', 'importe', 'value'],
  credit: ['credit', 'bij', 'haben', 'inkomsten', 'credit amount', 'paid in'],
  debit: ['debet', 'debit', 'af', 'soll', 'uitgaven', 'debit amount', 'paid out'],
  sign: ['af bij', 'af/bij', '+/-', 'debit/credit', 'credit/debit', 'd/c'],
  fee: ['fee'],
  balance: ['saldo', 'saldo na verrichting', 'saldo na transactie', 'saldo na boeking', 'saldo nach buchung', 'solde', 'solde apres operation',
    'balance', 'running balance', 'kontostand'],
  account: ['rekeningnummer', 'rekening', 'nr v/d rekening', 'rekening opdrachtgever', 'numero de compte', 'compte', 'account',
    'iban auftragskonto', 'iban auftraggeberkonto', 'auftragskonto', 'eigene iban', 'posted account', 'accountnum', 'account name', 'product'],
  id: ['transactienummer', 'volgnummer', 'nummer van de verrichting', 'referentie', 'ref. v/d verrichting', 'numero de transaction',
    'numero de sequence', 'transaction id', 'transferwise id'],
  status: ['status', 'statut', 'state', 'estado', 'info'],
  cur: ['munt', 'munteenheid', 'devies', 'valuta rekening', 'currency', 'posted currency', 'devise', 'wahrung', 'waehrung', 'moneda', 'divisa'],
  // The first one found becomes the line's title, so the other party's name comes first.
  text: ['naam tegenpartij', 'naam van de tegenpartij', 'naam v/d tegenpartij', 'naam tegenpartij bevat', 'tegenpartij', 'naam / omschrijving',
    'nom de la contrepartie', 'zahlungsempfanger*in', 'beguenstigter/zahlungspflichtiger', 'begunstigter / auftraggeber',
    'auftraggeber / begunstigter', 'auftraggeber/empfanger', 'name zahlungsbeteiligter', 'zahlungspflichtige*r', 'partnername', 'partner name',
    'counter party', 'payee', 'empfanger', 'name', 'omschrijving', 'beschrijving', 'description', 'transactie', 'type verrichting', 'mededeling', 'mededeling 1',
    'mededeling 2', 'mededelingen', 'vrije mededeling', 'communication', 'communications', 'transaction', 'transactions', 'bericht', 'details',
    'verwendungszweck', 'buchungstext', 'buchungs-details', 'zahlungsreferenz', 'libelle', 'libelle operation', "detail de l'ecriture",
    'label', 'concepto', 'descripcion', 'transaction description', 'description1', 'description2', 'description3', 'memo',
    'payment reference', 'reference', 'mas datos'],
};
const REFUSED = /weiger|refus|declin|revert|fail|annul|cancel|pending|vorgemerkt|abgelehnt|attente|rechaz|pendiente/i;
const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/;

// Errors carry a code + args so the app can say them in the user's language; the English message is for node tools.
const fail = (code, args, msg) => Object.assign(new Error(msg), { code, args });

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
  .replace(/\s*:$/, '').replace(/\s*\((eur|euros|gbp|usd|chf|€|£|\$)\)$/, '');

// Bank files are UTF-8 or Windows-1252 (a bad UTF-8 decode leaves U+FFFD behind); Excel's "Unicode text" is UTF-16 with a BOM.
function decode(bytes) {
  if ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF)) return new TextDecoder(bytes[0] === 0xFF ? 'utf-16le' : 'utf-16be').decode(bytes);
  const t = new TextDecoder('utf-8').decode(bytes);
  return t.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : t;
}

function splitRows(text, d) {
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// 2026-12-18, 18/12/2026, 18.12.26, 20261218, 18 Dec 2026. mdy: the file writes month/day (US style).
function parseDate(s, mdy) {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\b/), y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/))) { [, d, mo, y] = m; if (mdy) [d, mo] = [mo, d]; }
  else if ((m = t.match(/^(\d{4})(\d{2})(\d{2})$/))) [, y, mo, d] = m;
  else if ((m = t.match(/^(\d{1,2})[ -]([a-z]{3})[a-z]*\.?[ -](\d{2}|\d{4})\b/i)) && MONTHS.includes(m[2].toLowerCase()))
    [d, mo, y] = [m[1], String(MONTHS.indexOf(m[2].toLowerCase()) + 1), m[3]];
  else return null;
  if (y.length === 2) y = '20' + y;
  if (new Date(Date.UTC(+y, +mo - 1, +d)).getUTCDate() !== +d || +mo < 1 || +mo > 12) return null; // no 31 Feb, no month 13
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

// "1.234,56 EUR" / "-12,50" (comma decimals) or "1,234.56" / "-12.50" (dot decimals) -> cents, NaN if not a number.
// Bank apps often show a minus as − (U+2212) or – (U+2013): pasted, it must stay a minus.
function parseCents(s, comma) {
  let t = s.replace(/[\u2212\u2013]/g, '-').replace(/[^\d.,+-]/g, '').replace(/^(.+)-$/, '-$1'); // "12,50-": some banks put the minus after
  t = comma ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return NaN;
  return Math.round(Number(t) * 100);
}
// What a person types or pastes: "1234,56", "1.234,56", "1234.56", "1,234.56", "1 234,56" or "1.234,56 €". The last separator is the
// decimal one when 1-2 digits follow it; otherwise it groups thousands ("1.234", "1,234").
const parseTyped = s => parseCents(s, ((s.match(/[.,]/g) || []).pop() === ',') === /[.,]\d{1,2}\D*$/.test(s));

// Finds the header row and the column of each role. Returns null if this delimiter gives no header.
function findHeader(rows) {
  for (let r = 0; r < Math.min(rows.length, 40); r++) {
    const h = rows[r].map(norm), col = {};
    for (const role in NAMES) {
      for (const n of NAMES[role]) { const i = h.indexOf(n); if (i >= 0) { col[role] = i; break; } }
    }
    col.text = NAMES.text.map(n => h.indexOf(n)).filter(i => i >= 0);
    if (col.date !== undefined && (col.amount !== undefined || (col.credit !== undefined && col.debit !== undefined))) return { r, col, names: rows[r] };
  }
  return null;
}

// Parses one CSV export into one part per account in it. Throws on anything that would make a balance wrong.
function parse(text) {
  let rows, head;
  for (const d of [';', ',', '\t']) { rows = splitRows(text, d); head = findHeader(rows); if (head) { head.delim = d; break; } }
  const first = text.split(/\r?\n/)[0].slice(0, 200);
  if (!head) throw fail('cols', [first], 'No date and amount columns found. First line: ' + first);
  const { col } = head, body = rows.slice(head.r + 1);
  const cell = (row, i) => (i === undefined ? '' : (row[i] || '').trim());
  // Argenta and old DKB files put the account on a line above the header ("Nr v/d rekening :;BE..", "DE.. / Girokonto"): use the
  // first IBAN there.
  const above = rows.slice(0, head.r).flat().map(c => c.split('/')[0].replace(/\s/g, '').toUpperCase()).find(c => IBAN.test(c)) || null;
  const money = body.flatMap(row => ['amount', 'balance', 'credit', 'debit', 'fee'].map(k => cell(row, col[k]))).filter(Boolean);
  const comma = money.some(v => /,\d{1,2}\D*$/.test(v)) || (head.delim === ';' && !money.some(v => /\.\d{1,2}\D*$/.test(v)));
  const num = (row, k, line) => {
    const v = parseCents(cell(row, col[k]), comma);
    if (Number.isNaN(v)) throw fail('amount', [line, cell(row, col[k])], `Line ${line}: "${cell(row, col[k])}" is not an amount`);
    return v;
  };
  // US-style month/day (Deutsche Bank's English export): only when some second part is above 12 and no first part is.
  const dm = body.map(row => cell(row, col.date).match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2}/)).filter(Boolean);
  const mdy = dm.some(m => +m[2] > 12) && !dm.some(m => +m[1] > 12);
  // Currency per line: its currency column, else what the header or amounts show ("Amount (GBP)", "£5.44"), else pound for a UK sort
  // code (Barclays, Lloyds and NatWest name no currency), else euro.
  // shortcut: an Irish file with a sort code and no currency column reads as pound; add a currency choice per account if one turns up.
  const shown = (head.names.join(' ') + ' ' + money.join(' ')).match(/(?<![a-z])(eur|gbp|usd|chf)(?![a-z])|[€£$]/i);
  const uk = head.names.some(n => norm(n) === 'sort code') || body.some(row => row.some(c => /^(\d{2}-\d{2}-\d{2} |\d{6}-)\d{8}$/.test(c.trim())));
  const fileCur = shown ? { '€': 'EUR', '£': 'GBP', $: 'USD' }[shown[0]] || shown[1].toUpperCase() : uk ? 'GBP' : 'EUR';
  const parts = new Map();
  body.forEach((row, i) => {
    const line = head.r + i + 2, date = parseDate(cell(row, col.date), mdy);
    if (!date) return; // blank, summary or not-yet-booked line
    if (REFUSED.test(cell(row, col.status))) return;
    let cents;
    if (cell(row, col.amount)) {
      cents = num(row, 'amount', line);
      if (/^(af|d|debit|-)$/i.test(cell(row, col.sign))) cents = -Math.abs(cents);
    } else {
      if (!cell(row, col.credit) && !cell(row, col.debit)) throw fail('noamount', [line], `Line ${line}: no amount`);
      cents = (cell(row, col.credit) ? num(row, 'credit', line) : 0) - (cell(row, col.debit) ? Math.abs(num(row, 'debit', line)) : 0);
    }
    if (cell(row, col.fee)) cents -= num(row, 'fee', line); // Revolut charges the fee on top of the amount
    const bal = cell(row, col.balance) ? num(row, 'balance', line) : null;
    const text = [...new Set(col.text.map(c => cell(row, c)).filter(Boolean))].join(' | ');
    let acct = cell(row, col.account).replace(/\s/g, '');
    acct = IBAN.test(acct.toUpperCase()) ? acct.toUpperCase() : cell(row, col.account) || above;
    const cur = (cell(row, col.cur).toUpperCase().match(/^[A-Z]{3}$/) || [fileCur])[0];
    if (!parts.has(acct + '|' + cur)) parts.set(acct + '|' + cur, { account: acct, cur, txs: [], seen: {} });
    const p = parts.get(acct + '|' + cur);
    // nth identical line in this file: two equal coffees on one day stay two, the same line in an overlapping export stays one.
    const base = cell(row, col.id) || `${date}|${cents}|${text}`;
    p.seen[base] = (p.seen[base] || 0) + 1;
    p.txs.push({ key: `${base}#${p.seen[base]}`, date, cents, text, bal });
  });
  return { parts: [...parts.values()].map(p => ({ account: p.account, cur: p.cur, txs: p.txs, anchor: newestBalance(p.txs) })), columns: head.names };
}

// Balance after the newest line of a part with a balance column: {date, cents, n} where n = lines on that date it includes.
function newestBalance(txs) {
  const b = txs.filter(t => t.bal !== null);
  if (!b.length) return null;
  // Exports list oldest-first or newest-first; the balance chain tells which.
  let up = 0, down = 0;
  for (let i = 1; i < b.length; i++) {
    if (b[i].bal === b[i - 1].bal + b[i].cents) up++;
    if (b[i - 1].bal === b[i].bal + b[i - 1].cents) down++;
  }
  const newest = down > up || (down === up && b[0].date > b[b.length - 1].date) ? b[0] : b[b.length - 1];
  return { date: newest.date, cents: newest.bal, n: b.filter(t => t.date === newest.date).length };
}

// Store: {accounts: {id: {name, cur, anchor: {date, cents, n} | null, txs: {key: {date, cents, text}}, monthly?: {key: {day, cents, text,
// next}}}}}. JSON-safe, kept on the phone only.
const empty = () => ({ accounts: {} });
const currency = acc => acc.cur || 'EUR'; // stores from before 0.3 have no currency: all euro
// The same account name in another currency (Revolut calls every pocket "Current") stays apart as "Current GBP".
const idFor = (store, id, cur) => (store.accounts[id] && currency(store.accounts[id]) !== cur ? id + ' ' + cur : id);
const label = id => (IBAN.test(id) ? 'Rekening ' + id.slice(-4) : id);

// Adds one account part of a parsed export. `id` is needed when the file names no account. Returns how many lines were new.
function add(store, part, id = part.account, name) {
  if (!id) throw new Error('This file names no account: choose the account');
  const acc = store.accounts[id] || (store.accounts[id] = { name: name || label(id), cur: part.cur, anchor: null, txs: {} });
  if (part.cur !== currency(acc)) throw new Error(`This file is in ${part.cur}, the account in ${currency(acc)}`);
  const fresh = [];
  for (const t of part.txs) if (!acc.txs[t.key]) { acc.txs[t.key] = { date: t.date, cents: t.cents, text: t.text }; fresh.push(t); }
  const added = fresh.length;
  // A line typed by hand (a ticket) that the bank now books, same amount within a week after its date, goes: else a file without a
  // balance column counts it twice. shortcut: matched by amount only; an equal amount booked that week stands in for it.
  for (const [k, t] of Object.entries(acc.txs)) {
    if (!t.at) continue;
    const i = fresh.findIndex(x => x.cents === t.cents && x.date >= t.date && Date.parse(x.date) - Date.parse(t.date) <= 7 * 864e5);
    if (i >= 0) { delete acc.txs[k]; fresh.splice(i, 1); }
  }
  const a = part.anchor, s = acc.anchor;
  // A later export of the same day holds more lines; an older re-import or the same file again must not roll the balance back
  // (nor drop the lines typed since: see addLine).
  if (a && (!s || a.date > s.date || (a.date === s.date && a.n > s.n))) acc.anchor = { ...a, at: Date.now() };
  // The file holds the real bills and income up to its newest day, so the monthly copies of those days go (no double count).
  // shortcut: a bill the bank books a few days late drops out until the next export holds it; match by amount if that bites.
  const upTo = part.txs.reduce((m, t) => (t.date > m ? t.date : m), '');
  for (const [k, t] of Object.entries(acc.txs)) if (t.monthly && t.date <= upTo) delete acc.txs[k];
  return added;
}

// Monthly bills (cents < 0) and income on a set day; day 29-31 falls on the last day of a shorter month. `next` = the next date to book.
const onDay = (y, m, d) => new Date(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))).toISOString().slice(0, 10);
function addMonthly(acc, cents, day, text, today) {
  const [y, m] = today.split('-').map(Number), here = onDay(y, m - 1, day);
  (acc.monthly || (acc.monthly = {}))['r' + Date.now()] = { day, cents, text, next: here >= today ? here : onDay(y, m, day) };
}
// Books every monthly line due up to `today` as a normal line: it counts when dated after the anchor's day, like a line from a file.
function bookMonthly(acc, today) {
  let n = 0;
  for (const [id, r] of Object.entries(acc.monthly || {})) {
    for (; r.next <= today; n++) {
      acc.txs[id + '|' + r.next] = { date: r.next, cents: r.cents, text: r.text, monthly: id };
      const [y, m] = r.next.split('-').map(Number);
      r.next = onDay(y, m, r.day); // m is 1-based: this is the month after
    }
  }
  return n;
}

// Balance the user read in the bank app at home, at the end of `date` (booked balance, not "available").
function setStart(acc, cents, date) { acc.anchor = { date, cents, n: 0, at: Date.now() }; }

// A line the user adds by hand or from a ticket photo (cents < 0 = spent). It counts when it is dated after the anchor's day, or was
// added after the anchor was set: a ticket of today counts on top of a balance read this morning, not on top of one read tonight.
function addLine(acc, cents, date, text) {
  const at = Date.now();
  acc.txs['m' + at] = { date, cents, text, at };
}

// The total on a receipt, from the text the phone read off the photo: the last amount on the first line that names the total (TOTAAL,
// SUMME, A PAYER, ...), else on the first card payment line, else a subtotal, else the largest amount. NaN if there is no amount.
// `sure`: only a total or card payment line counts (NaN otherwise). OCR reads O for 0 now and then (t[o0]t), and "SOUS -TOTAL".
const TICKET = [/(?<!sub[ -]*|s[o0]us[ -]*)t[o0]ta[a]?l|te betalen|net a payer|a payer|zu zahlen|(?<!zwischen)summe|gesamt|amount due|balance due|a pagar/,
  /bancontact|payconiq|maestro|visa|mastercard|betaald|paid|card|carte|tarjeta/, /sub[ -]*t[o0]ta|s[o0]us[ -]*t[o0]tal|zwischensumme/];
// 23,45 · 23.45 · 1.234,56 · 1 234,56 · "23, 45"; not dates like 21.12.26 or percentages
const ticketLines = text => text.split('\n').map(l => ({ t: norm(l), cents: [...l.matchAll(/(?<![\d.,])(\d{1,3}(?:[ .]\d{3})+|\d+) ?[.,] ?(\d{2})(?![\d%]|[.,]\d)/g)]
  .map(m => Number(m[1].replace(/[ .]/g, '') + m[2])) })).filter(l => l.cents.length);
function ticketTotal(text, sure) {
  const lines = ticketLines(text);
  for (const re of sure ? TICKET.slice(0, 2) : TICKET) { const l = lines.find(x => re.test(x.t)); if (l) return l.cents[l.cents.length - 1]; }
  return lines.length && !sure ? Math.max(...lines.flatMap(l => l.cents)) : NaN;
}
// Every amount on the receipt once, largest first: the buttons under the amount, for when the total picked is not the right one.
const ticketAmounts = text => [...new Set(ticketLines(text).flatMap(l => l.cents))].filter(c => c > 0).sort((a, b) => b - a);

// Where the receipt is in a photo, from the grey pixels g of a small copy (w × h): the largest bright patch, split from the table by the
// Otsu threshold. Gives its box {x, y, w, h} and per box row the paper's [left, right] one pixel in ([w, -1] = no paper in that row),
// so the table around it can be painted over; null when there is no clear paper or it fills the photo (a close-up).
function paperBox(g, w, h) {
  const hist = new Array(256).fill(0);
  for (const v of g) hist[v]++;
  let sum = 0, sB = 0, wB = 0, best = -1, t = 128;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    const wF = g.length - wB;
    if (!wB) continue;
    if (!wF) break;
    sB += i * hist[i];
    const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2;
    if (v > best) { best = v; t = i; }
  }
  const lab = new Int32Array(w * h), stack = [];
  let top = null, n = 0;
  for (let s = 0; s < w * h; s++) {
    if (lab[s] || g[s] <= t) continue;
    const c = { id: ++n, size: 0, x0: w, x1: 0, y0: h, y1: 0 };
    lab[s] = c.id; stack.push(s);
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p - x) / w;
      c.size++; c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y);
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && !lab[q] && g[q] > t) { lab[q] = c.id; stack.push(q); }
      }
    }
    if (!top || c.size > top.size) top = c;
  }
  if (!top) return null;
  const bw = top.x1 - top.x0 + 1, bh = top.y1 - top.y0 + 1;
  if (top.size < 0.03 * w * h || bw * bh > 0.8 * w * h) return null;
  const rows = [];
  for (let y = top.y0; y <= top.y1; y++) {
    let l = w, r = -1;
    for (let x = top.x0; x <= top.x1; x++) if (lab[y * w + x] === top.id) { l = Math.min(l, x); r = x; }
    rows.push(y === top.y0 || y === top.y1 || r < 0 ? [bw, -1] : [l + 1 - top.x0, r - 1 - top.x0]);
  }
  return { x: top.x0, y: top.y0, w: bw, h: bh, rows };
}

// Estimated balance of one account = anchor + every line booked after the anchor's day (+ lines typed after it was set). null until
// there is an anchor.
function estimate(acc) {
  if (!acc.anchor) return null;
  const all = Object.values(acc.txs), after = all.filter(t => t.date > acc.anchor.date || t.at > (acc.anchor.at || 0));
  const asOf = all.reduce((m, t) => (t.date > m ? t.date : m), acc.anchor.date);
  return { cents: acc.anchor.cents + after.reduce((s, t) => s + t.cents, 0), asOf, after };
}

// Sum per currency over the accounts that have a balance (pounds and euros are never added up): {sums: {EUR: cents, GBP: cents}, asOf,
// missing}; asOf = the stalest of them, `missing` = accounts still without a start balance.
function total(store) {
  const accs = Object.values(store.accounts), sums = {}, asOf = [];
  for (const a of accs) {
    const e = estimate(a);
    if (e) { sums[currency(a)] = (sums[currency(a)] || 0) + e.cents; asOf.push(e.asOf); }
  }
  return asOf.length ? { sums, asOf: asOf.sort()[0], missing: accs.length - asOf.length } : null;
}

const Saldo = { decode, parse, add, setStart, addLine, addMonthly, bookMonthly, ticketTotal, ticketAmounts, paperBox, estimate, total, empty, currency, idFor, parseCents, parseTyped, parseDate };
if (typeof module !== 'undefined') module.exports = Saldo;
