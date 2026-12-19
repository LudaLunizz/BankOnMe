// node test/core.test.js — made-up exports in the layouts of the banks (no real data here; real files go in test/real/).
'use strict';
const assert = require('node:assert/strict');
const S = require('../assets/core.js');
const { argenta, crelan, kbc, belfius, bnp, ing, ingnl, revolut, split } = require('./fixtures.js');
const one = text => { const f = S.parse(text); assert.equal(f.parts.length, 1); return f.parts[0]; };


// Argenta: account from the line above the header, both dates handled, text joined.
let p = one(argenta);
assert.equal(p.account, 'BE11973125936548');
assert.deepEqual(p.txs.map(t => [t.date, t.cents]), [['2026-12-18', -8028], ['2026-12-16', 150000]]);
assert.equal(p.anchor, null);
assert.equal(p.txs[0].text, 'DELHAIZE | Betaling Bancontact');

// Crelan: dot decimals, balance after the newest line.
p = one(crelan);
assert.equal(p.account, 'BE91103012345676');
assert.deepEqual(p.anchor, { date: '2026-12-18', cents: 47815, n: 1 });
assert.equal(p.txs[1].cents, -200);

// Argenta + Crelan in one store: Crelan has its balance, Argenta needs a start balance once.
let st = S.empty();
S.add(st, one(argenta), undefined, 'Argenta');
S.add(st, one(crelan), undefined, 'Crelan');
assert.equal(S.total(st).cents, 47815);
assert.equal(S.total(st).missing, 1);
S.setStart(st.accounts.BE11973125936548, 100000, '2026-12-17'); // read in the bank app on the evening of the 17th
assert.equal(S.estimate(st.accounts.BE11973125936548).cents, 100000 - 8028);
assert.deepEqual(S.total(st), { cents: 100000 - 8028 + 47815, asOf: '2026-12-18', missing: 0 });
// Next day's exports overlap: only new lines count.
assert.equal(S.add(st, one(argenta)), 0);
assert.equal(S.add(st, one(crelan.replace('Datum;', 'Datum;').replace('18/12/2026;-21.85;478.15', '19/12/2026;-10.00;468.15;EUR;Bakker;;Kaartbetaling;;BE91 1030 1234 5676\n18/12/2026;-21.85;478.15'))), 1);
assert.equal(S.estimate(st.accounts.BE91103012345676).cents, 46815);

// KBC: two accounts in one file, each with its own newest balance.
let f = S.parse(kbc);
assert.deepEqual(f.parts.map(q => [q.account, q.txs.length, q.anchor.cents]), [['BE68539007547034', 3, 149650], ['BE05735000000075', 1, 510000]]);
st = S.empty();
for (const q of f.parts) S.add(st, q);
assert.equal(S.total(st).cents, 149650 + 510000);
assert.equal(st.accounts.BE68539007547034.name, 'Rekening 7034');
// Same file again: nothing new. A morning export of the same day (fewer lines) must not roll the balance back.
assert.equal(S.parse(kbc).parts.reduce((n, q) => n + S.add(st, q), 0), 0);
S.add(st, S.parse(kbc.split('\n').filter((l, i) => i !== 1).join('\n')).parts[0]);
assert.equal(st.accounts.BE68539007547034.anchor.cents, 149650);

// Belfius: no balance -> null until a start is set.
p = one(belfius);
st = S.empty();
S.add(st, p);
assert.equal(S.total(st), null);
S.setStart(st.accounts[p.account], 100000, '2026-12-17');
assert.equal(S.total(st).cents, 100000 - 4217);

// BNP: refused line skipped.
assert.deepEqual(one(bnp).txs.map(t => t.cents), [-2000]);

// ING BE: equal lines count twice, an overlapping export later adds nothing.
st = S.empty();
assert.equal(S.add(st, one(ing)), 2);
assert.equal(S.add(st, one(ing)), 0);

// ING NL: Af/Bij sign, yyyymmdd.
assert.deepEqual(one(ingnl).txs.map(t => [t.date, t.cents]), [['2026-12-18', -1234], ['2026-12-17', 10000]]);

// Revolut: one part per product, fee counted so the balance chain holds.
f = S.parse(revolut);
assert.deepEqual(f.parts.map(q => [q.account, q.txs.length, q.anchor && q.anchor.cents]), [['Current', 2, 7210], ['Savings', 1, 22000]]);
assert.equal(f.parts[0].txs[1].cents, -1550);
assert.equal(f.parts[0].txs[1].text, 'Lunch, big');

// Credit/debit columns, no account: the app must say which account it is.
p = one(split);
assert.equal(p.account, null);
assert.deepEqual(p.txs.map(t => t.cents), [-1200, 500]);
st = S.empty();
assert.throws(() => S.add(st, p), /kies de rekening/);
assert.equal(S.add(st, p, 'acc1', 'Contant'), 2);

// Windows-1252 file (é as one byte) decodes.
const bytes = Uint8Array.from([...`Date;Montant;Communication\n18/12/2026;-1,00;caf\xe9\n`].map(c => c.charCodeAt(0)));
assert.equal(one(S.decode(bytes)).txs[0].text, 'café');

// A dated line with a broken amount stops the import; an unknown file says what it saw.
assert.throws(() => S.parse('Datum;Bedrag\n18/12/2026;abc\n'), /Regel 2/);
assert.throws(() => S.parse('foo;bar\n1;2\n'), /Eerste regel: foo;bar/);

assert.equal(S.parseCents('1.234,56 EUR', true), 123456);
assert.equal(S.parseCents('-1,234.56', false), -123456);
for (const [s, c] of [['1234,56', 123456], ['1.234,56', 123456], ['1234.56', 123456], ['1234', 123400], ['1.234', 123400], ['-5', -500]])
  assert.equal(S.parseTyped(s), c, s);
assert.equal(S.euro(-123456), '-€ 1.234,56');
console.log('core: all checks pass');
