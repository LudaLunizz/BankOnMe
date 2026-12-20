// Runs real exports through the engine, the way the app does.
// node test/try.js [--start ACCOUNT=1234,56@2026-12-18]... FILE.csv...   (files in the order you got them; keep real files in test/real/)
// Files without an account number go into an account named after the file.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const S = require('../assets/core.js');
const fmt = (c, cur = 'EUR') => new Intl.NumberFormat('nl-BE', { style: 'currency', currency: cur }).format(c / 100);

const args = process.argv.slice(2), st = S.empty(), starts = [];
while (args[0] === '--start') {
  const m = (args[1] || '').match(/^(.+)=(.+)@(.+)$/);
  const cents = m && S.parseTyped(m[2]), date = m && S.parseDate(m[3]);
  if (!m || Number.isNaN(cents) || !date) throw new Error('--start needs ACCOUNT=AMOUNT@DATE, e.g. BE11973125936548=1234,56@2026-12-18');
  starts.push({ id: m[1].replace(/\s/g, ''), cents, date });
  args.splice(0, 2);
}
if (!args.length) { console.log('usage: node test/try.js [--start ACCOUNT=1234,56@2026-12-18]... FILE.csv...'); process.exit(1); }

for (const p of args) {
  const f = S.parse(S.decode(fs.readFileSync(p)));
  console.log(`\n${p}\n  columns: ${f.columns.join(' ; ')}`);
  for (const q of f.parts) {
    const dates = q.txs.map(t => t.date).sort();
    const id = S.idFor(st, q.account || path.basename(p), q.cur);
    console.log(`  account ${q.account || '(not in file, using "' + id + '")'}: ${q.txs.length} lines, ${dates[0]} .. ${dates[dates.length - 1]}, ` +
      `balance in file: ${q.anchor ? `${fmt(q.anchor.cents, q.cur)} after ${q.anchor.date}` : 'none'}, new: ${S.add(st, q, id)}`);
  }
}
for (const s of starts) {
  if (!st.accounts[s.id]) throw new Error(`--start: no account ${s.id}; accounts: ${Object.keys(st.accounts).join(', ')}`);
  S.setStart(st.accounts[s.id], s.cents, s.date);
}
console.log('\n=== estimate ===');
for (const [id, a] of Object.entries(st.accounts)) {
  const e = S.estimate(a);
  console.log(e ? `${id}: ${fmt(e.cents, a.cur)}  (as of ${e.asOf}; ${fmt(a.anchor.cents, a.cur)} on ${a.anchor.date} + ${e.after.length} lines after)`
    : `${id}: no balance in the files -> add --start ${id}=AMOUNT@DATE (booked balance from the bank app, end of that day)`);
}
const t = S.total(st);
if (t) console.log(`TOTAL ${Object.entries(t.sums).map(([c, v]) => fmt(v, c)).join(' + ')} (as of ${t.asOf}${t.missing ? `, ${t.missing} account(s) without a balance left out` : ''})`);
const all = Object.values(st.accounts).flatMap(a => Object.values(a.txs).map(x => ({ ...x, acc: a.name, cur: a.cur })));
for (const x of all.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8))
  console.log(`  ${x.date}  ${fmt(x.cents, x.cur).padStart(12)}  ${x.acc.padEnd(14)} ${x.text.slice(0, 44)}`);
