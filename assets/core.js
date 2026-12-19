// BankOnMe core: reads bank CSV exports and estimates the balance of every account in them. Runs in the app's WebView and in node (tests).
// Money is kept in integer cents. Nothing here talks to the network.
'use strict';

// Header names per role, unaccented, lower case, no trailing ":", best first. NL/FR/EN/DE names; checked layouts: KBC, Belfius,
// BNP Paribas Fortis, ING (BE + NL), Argenta, Crelan, Revolut. Any bank whose header uses these words works the same way.
const NAMES = {
  date: ['boekingsdatum', 'boekdatum', 'uitvoeringsdatum', 'datum', 'valutadatum', 'datum v. verrichting', 'transactiedatum',
    'verrichtingsdatum', 'datum verrichting', 'date de comptabilisation', "date d'execution", 'date operation', 'date', 'date valeur',
    'completed date', 'booking date', 'transaction date', 'value date', 'buchungstag', 'buchungsdatum'],
  amount: ['bedrag', 'bedrag v/d verrichting', 'bedrag (eur)', 'transactiebedrag', 'montant', 'montant (eur)', 'amount', 'betrag', 'betrag (eur)'],
  credit: ['credit', 'bij', 'credit (eur)', 'haben', 'inkomsten'],
  debit: ['debet', 'debit', 'af', 'debit (eur)', 'soll', 'uitgaven'],
  sign: ['af bij', 'af/bij', '+/-', 'debit/credit', 'credit/debit', 'd/c'],
  fee: ['fee'],
  balance: ['saldo', 'saldo na verrichting', 'saldo na transactie', 'saldo na boeking', 'saldo (eur)', 'solde', 'solde apres operation',
    'balance', 'kontostand'],
  account: ['rekeningnummer', 'rekening', 'nr v/d rekening', 'rekening opdrachtgever', 'numero de compte', 'compte', 'account', 'iban', 'product'],
  id: ['transactienummer', 'volgnummer', 'nummer van de verrichting', 'referentie', 'ref. v/d verrichting', 'numero de transaction',
    'numero de sequence', 'reference', 'transaction id'],
  status: ['status', 'statut', 'state'],
  text: ['naam tegenpartij', 'naam van de tegenpartij', 'naam v/d tegenpartij', 'naam tegenpartij bevat', 'tegenpartij', 'naam / omschrijving',
    'nom de la contrepartie', 'omschrijving', 'beschrijving', 'description', 'transactie', 'type verrichting', 'mededeling', 'mededeling 1',
    'mededeling 2', 'mededelingen', 'vrije mededeling', 'communication', 'communications', 'transaction', 'bericht', 'details', 'verwendungszweck'],
};
const REFUSED = /weiger|refus|declin|revert|fail|annul|cancel|pending/i;
const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/;

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').replace(/\s*:$/, '').trim().toLowerCase();

// Bank files are UTF-8 or Windows-1252; a bad UTF-8 decode leaves U+FFFD behind.
function decode(bytes) {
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

function parseDate(s) {
  let m = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})\b/), y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/))) [, d, mo, y] = m;
  else if ((m = s.trim().match(/^(\d{4})(\d{2})(\d{2})$/))) [, y, mo, d] = m;
  else return null;
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

// "1.234,56 EUR" / "-12,50" (comma decimals) or "1,234.56" / "-12.50" (dot decimals) -> cents, NaN if not a number.
function parseCents(s, comma) {
  let t = s.replace(/[^\d.,+-]/g, '');
  t = comma ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return NaN;
  return Math.round(Number(t) * 100);
}
// What a person types: "1234,56", "1.234,56" or "1234.56".
const parseTyped = s => parseCents(s, s.includes(',') || !/\.\d{1,2}\s*$/.test(s));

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
  if (!head) throw new Error('Geen kolommen voor datum en bedrag gevonden. Eerste regel: ' + text.split(/\r?\n/)[0].slice(0, 200));
  const { col } = head, body = rows.slice(head.r + 1);
  const cell = (row, i) => (i === undefined ? '' : (row[i] || '').trim());
  // Argenta puts the account on a line above the header ("Nr v/d rekening :;BE.."): use the first IBAN there.
  const above = rows.slice(0, head.r).flat().map(c => c.replace(/\s/g, '').toUpperCase()).find(c => IBAN.test(c)) || null;
  const money = body.flatMap(row => ['amount', 'balance', 'credit', 'debit', 'fee'].map(k => cell(row, col[k]))).filter(Boolean);
  const comma = money.some(v => /,\d{1,2}\D*$/.test(v)) || (head.delim === ';' && !money.some(v => /\.\d{1,2}\D*$/.test(v)));
  const num = (row, k, line) => {
    const v = parseCents(cell(row, col[k]), comma);
    if (Number.isNaN(v)) throw new Error(`Regel ${line}: "${cell(row, col[k])}" is geen bedrag`);
    return v;
  };
  const parts = new Map();
  body.forEach((row, i) => {
    const line = head.r + i + 2, date = parseDate(cell(row, col.date));
    if (!date) return; // blank, summary or not-yet-booked line
    if (REFUSED.test(cell(row, col.status))) return;
    let cents;
    if (col.amount !== undefined) {
      cents = num(row, 'amount', line);
      if (/^(af|d|debit|-)$/i.test(cell(row, col.sign))) cents = -Math.abs(cents);
    } else {
      if (!cell(row, col.credit) && !cell(row, col.debit)) throw new Error(`Regel ${line}: geen bedrag`);
      cents = (cell(row, col.credit) ? num(row, 'credit', line) : 0) - (cell(row, col.debit) ? Math.abs(num(row, 'debit', line)) : 0);
    }
    if (cell(row, col.fee)) cents -= num(row, 'fee', line); // Revolut charges the fee on top of the amount
    const bal = cell(row, col.balance) ? num(row, 'balance', line) : null;
    const text = [...new Set(col.text.map(c => cell(row, c)).filter(Boolean))].join(' | ');
    let acct = cell(row, col.account).replace(/\s/g, '');
    acct = IBAN.test(acct.toUpperCase()) ? acct.toUpperCase() : cell(row, col.account) || above;
    if (!parts.has(acct)) parts.set(acct, { account: acct, txs: [], seen: {} });
    const p = parts.get(acct);
    // nth identical line in this file: two equal coffees on one day stay two, the same line in an overlapping export stays one.
    const base = cell(row, col.id) || `${date}|${cents}|${text}`;
    p.seen[base] = (p.seen[base] || 0) + 1;
    p.txs.push({ key: `${base}#${p.seen[base]}`, date, cents, text, bal });
  });
  return { parts: [...parts.values()].map(p => ({ account: p.account, txs: p.txs, anchor: newestBalance(p.txs) })), columns: head.names };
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

// Store: {accounts: {id: {name, anchor: {date, cents, n} | null, txs: {key: {date, cents, text}}}}}. JSON-safe, kept on the phone only.
const empty = () => ({ accounts: {} });
const label = id => (IBAN.test(id) ? 'Rekening ' + id.slice(-4) : id);

// Adds one account part of a parsed export. `id` is needed when the file names no account. Returns how many lines were new.
function add(store, part, id = part.account, name) {
  if (!id) throw new Error('Dit bestand noemt geen rekening: kies de rekening');
  const acc = store.accounts[id] || (store.accounts[id] = { name: name || label(id), anchor: null, txs: {} });
  let added = 0;
  for (const t of part.txs) if (!acc.txs[t.key]) { acc.txs[t.key] = { date: t.date, cents: t.cents, text: t.text }; added++; }
  const a = part.anchor, s = acc.anchor;
  // A later export of the same day holds more lines; an older re-import must not roll the balance back.
  if (a && (!s || a.date > s.date || (a.date === s.date && a.n >= s.n))) acc.anchor = a;
  return added;
}

// Balance the user read in the bank app at home, at the end of `date` (booked balance, not "available").
function setStart(acc, cents, date) { acc.anchor = { date, cents, n: 0 }; }

// Estimated balance of one account = anchor + every line booked after the anchor's day. null until there is an anchor.
function estimate(acc) {
  if (!acc.anchor) return null;
  const all = Object.values(acc.txs), after = all.filter(t => t.date > acc.anchor.date);
  const asOf = all.reduce((m, t) => (t.date > m ? t.date : m), acc.anchor.date);
  return { cents: acc.anchor.cents + after.reduce((s, t) => s + t.cents, 0), asOf, after };
}

// Sum over the accounts that have a balance; asOf = the stalest of them, `missing` = accounts still without a start balance.
function total(store) {
  const ids = Object.keys(store.accounts), est = ids.map(id => estimate(store.accounts[id])).filter(Boolean);
  if (!est.length) return null;
  return { cents: est.reduce((s, e) => s + e.cents, 0), asOf: est.map(e => e.asOf).sort()[0], missing: ids.length - est.length };
}

const euro = c => (c < 0 ? '-' : '') + '€ ' + (Math.abs(c) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+,)/g, '.');

const Saldo = { decode, parse, add, setStart, estimate, total, empty, label, euro, parseCents, parseTyped, parseDate };
if (typeof module !== 'undefined') module.exports = Saldo;
