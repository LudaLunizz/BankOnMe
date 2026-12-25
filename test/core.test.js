// node test/core.test.js — made-up exports in the layouts of the banks (no real data here; real files go in test/real/).
'use strict';
const assert = require('node:assert/strict');
const S = require('../assets/core.js');
const FIX = require('./fixtures.js');
const { argenta, crelan, kbc, belfius, bnp, ing, ingnl, revolut, split } = FIX;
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
assert.deepEqual(S.total(st).sums, { EUR: 47815 });
assert.equal(S.total(st).missing, 1);
S.setStart(st.accounts.BE11973125936548, 100000, '2026-12-17'); // read in the bank app on the evening of the 17th
assert.equal(S.estimate(st.accounts.BE11973125936548).cents, 100000 - 8028);
assert.deepEqual(S.total(st), { sums: { EUR: 100000 - 8028 + 47815 }, asOf: '2026-12-18', missing: 0 });
// Next day's exports overlap: only new lines count.
assert.equal(S.add(st, one(argenta)), 0);
assert.equal(S.add(st, one(crelan.replace('Datum;', 'Datum;').replace('18/12/2026;-21.85;478.15', '19/12/2026;-10.00;468.15;EUR;Bakker;;Kaartbetaling;;BE91 1030 1234 5676\n18/12/2026;-21.85;478.15'))), 1);
assert.equal(S.estimate(st.accounts.BE91103012345676).cents, 46815);

// KBC: two accounts in one file, each with its own newest balance.
let f = S.parse(kbc);
assert.deepEqual(f.parts.map(q => [q.account, q.txs.length, q.anchor.cents]), [['BE68539007547034', 3, 149650], ['BE05735000000075', 1, 510000]]);
st = S.empty();
for (const q of f.parts) S.add(st, q);
assert.deepEqual(S.total(st).sums, { EUR: 149650 + 510000 });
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
assert.deepEqual(S.total(st).sums, { EUR: 100000 - 4217 });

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
assert.throws(() => S.add(st, p), /choose the account/);
assert.equal(S.add(st, p, 'acc1', 'Contant'), 2);

// Windows-1252 file (é as one byte) decodes.
const bytes = Uint8Array.from([...`Date;Montant;Communication\n18/12/2026;-1,00;caf\xe9\n`].map(c => c.charCodeAt(0)));
assert.equal(one(S.decode(bytes)).txs[0].text, 'café');

// A dated line with a broken amount stops the import; an unknown file says what it saw.
assert.throws(() => S.parse('Datum;Bedrag\n18/12/2026;abc\n'), { code: 'amount', args: [2, 'abc'] });
assert.throws(() => S.parse('foo;bar\n1;2\n'), { code: 'cols', args: ['foo;bar'] });

// Other countries: [fixture, parts as [account, lines, balance in the file], first line [date, cents], its title].
const WORLD = [
  ['sparkasse', [['DE10100000000000000001', 2, null]], ['2026-12-18', -4590], 'STADTWERKE'],
  ['dkb', [['DE10100000000000000002', 2, null]], ['2026-12-18', -2735], 'Supermarkt'],
  ['dkbold', [['DE10100000000000000007', 2, null]], ['2026-12-18', -2735], 'Supermarkt'],
  ['ingde', [['DE10100000000000000003', 2, 118040]], ['2026-12-18', -1960], 'REWE'],
  ['n26', [['Main Account', 2, null], ['Savings', 1, null]], ['2026-12-18', -450], 'Cafe Test'],
  ['n26old', [[null, 2, null]], ['2026-12-18', -450], 'Cafe Test'],
  ['n26de', [[null, 2, null]], ['2026-12-18', -450], 'Cafe Test'],
  ['commerzbank', [['DE10100000000000000004', 2, null]], ['2026-12-18', -3210], 'Versicherung Dezember'],
  ['deutschebank', [[null, 2, null]], ['2026-12-18', -6000], 'TANKSTELLE'],
  ['volksbank', [['DE10100000000000000006', 2, 78080]], ['2026-12-18', -1920], 'Apotheke'],
  ['erste', [[null, 2, null]], ['2026-12-18', -2345], 'BILLA'],
  ['socgen', [[null, 2, null]], ['2026-12-18', -1530], 'CARTE X1234 MONOPRIX'],
  ['banquepostale', [[null, 2, null]], ['2026-12-18', -420], 'ACHAT CB BOULANGERIE 17.12.26'],
  ['boursorama', [['00012345678', 2, null]], ['2026-12-18', -3215], 'CARTE 17/12/26 SUPERMARCHE'],
  ['creditmutuel', [[null, 2, 48750]], ['2026-12-18', -1250], 'PAIEMENT CB PHARMACIE'],
  ['bnpfr', [[null, 2, null]], ['2026-12-18', -4580], 'FACTURE CARTE DU 17122026 CARREFOUR'],
  ['imagin', [[null, 2, 49001]], ['2026-12-18', -999], 'COMPRA TARJETA MERCADONA'],
  ['barclays', [['20-00-00 12345678', 2, null]], ['2026-12-18', -1299], 'STREAMING SERVICE'],
  ['lloyds', [[null, 2, 99660]], ['2026-12-18', -340], 'COFFEE SHOP'],
  ['natwest', [['TEST CURRENT', 2, 99101]], ['2026-12-18', -899], 'CARD 1234 18DEC26 , BOOKSHOP'],
  ['monzo', [[null, 2, 9575]], ['2026-12-17', 10000], 'Test Person'],
  ['starling', [[null, 2, 24690]], ['2026-12-17', 25000], 'Test Person'],
  ['nationwide', [[null, 2, 99456]], ['2026-12-18', -544], 'CORNER SHOP'],
  ['nationwidecard', [[null, 2, null]], ['2026-12-18', -544], 'CORNER SHOP'],
  ['aib', [['123456-12345678', 2, 47690]], ['2026-12-18', -2310], 'VDP-TESCO'],
  ['boi', [[null, 3, 119550]], ['2026-12-17', 200000], 'SALARY'],
  ['wise', [[null, 2, 9250]], ['2026-12-18', -750], 'Card transaction of 7.50 EUR issued by Museum'],
];
for (const [name, parts, first, title] of WORLD) {
  const f = S.parse(FIX[name]), t = f.parts[0].txs[0];
  assert.deepEqual(f.parts.map(q => [q.account, q.txs.length, q.anchor && q.anchor.cents]), parts, name);
  assert.deepEqual([t.date, t.cents, t.text.split(' | ')[0]], [...first, title], name);
}
// Deutsche Bank: an empty Betrag takes the Haben column.
assert.equal(one(FIX.deutschebank).txs[1].cents, 2500);
// Société Générale with a typographic apostrophe in the header reads the same.
assert.equal(one(FIX.socgen.replace(/'/g, '\u2019')).txs.length, 2);
// Starling's Reference is text, not an id: tomorrow's export with only a new "Coffee" line still adds it.
st = S.empty();
S.add(st, one(FIX.starling), 'starling');
assert.equal(S.add(st, one('Date,Counter Party,Reference,Type,Amount (GBP),Balance (GBP)\n19/12/2026,Coffee Place,Coffee,CONTACTLESS,-3.10,243.80\n'), 'starling'), 1);
// Currency: the UK files read as pound (from a currency column, "(GBP)", "£" or a sort code), every other layout as euro.
assert.deepEqual(Object.keys(FIX).filter(k => S.parse(FIX[k]).parts.some(q => q.cur !== 'EUR')),
  ['barclays', 'lloyds', 'natwest', 'monzo', 'starling', 'nationwide', 'nationwidecard']);
// Pounds and euros are summed apart; a pound file never lands in a euro account; Revolut's "Current" in GBP gets its own account.
st = S.empty();
S.add(st, one(FIX.argenta)); S.setStart(st.accounts.BE11973125936548, 100000, '2026-12-17');
S.add(st, one(FIX.starling), 'starling');
assert.deepEqual(S.total(st).sums, { EUR: 100000 - 8028, GBP: 24690 });
assert.throws(() => S.add(st, one(FIX.starling), 'BE11973125936548'), /in GBP, the account in EUR/);
S.add(st, S.parse(FIX.revolut).parts[0]);
const gbp = one(FIX.revolut.replace(/EUR/g, 'GBP').split('\n').filter(l => !l.includes('Savings')).join('\n'));
assert.equal(S.idFor(st, gbp.account, gbp.cur), 'Current GBP');
assert.equal(S.idFor(st, 'Current', 'EUR'), 'Current');
assert.equal(S.currency({}), 'EUR'); // an account saved before currencies existed
// Month/day files (Deutsche Bank in English) are recognised; day/month stays the default.
assert.deepEqual(one('Booking date;Amount\n12/18/2026;-1,00\n12/01/2026;2,00\n').txs.map(t => t.date), ['2026-12-18', '2026-12-01']);
assert.deepEqual(one('Booking date;Amount\n01/12/2026;-1,00\n').txs.map(t => t.date), ['2026-12-01']);
for (const [s, d] of [['18.12.26', '2026-12-18'], ['05 Jan 2026', '2026-01-05'], ['5 Sept 2026', '2026-09-05'], ['18-Dec-26', '2026-12-18'],
  ['31 Abc 2026', null], ['Kontostand', null], ['31/02/2026', null], ['00/12/2026', null], ['2026-13-01', null], ['29.02.2028', '2028-02-29']])
  assert.equal(S.parseDate(s), d, s);
assert.equal(S.parseCents('12,50-', true), -1250); // minus after the amount
assert.equal(S.parse(S.decode(new Uint8Array(Buffer.from('\ufeffDatum;Bedrag\n21/12/2026;-5,00\n', 'utf16le')))).parts[0].txs[0].cents, -500); // UTF-16

assert.equal(S.parseCents('1.234,56 EUR', true), 123456);
assert.equal(S.parseCents('-1,234.56', false), -123456);
assert.equal(S.parseCents('\u221212,50', true), -1250);
for (const [s, c] of [['1234,56', 123456], ['1.234,56', 123456], ['1234.56', 123456], ['1234', 123400], ['1.234', 123400], ['-5', -500],
  ['1,234.56', 123456], ['1,234', 123400], ['1 234,56', 123456], ['12,5', 1250], ['12.5', 1250],
  // pasted from a bank app: a currency after the amount, a typographic minus
  ['12,50 €', 1250], ['1.234,56 €', 123456], ['1,234.56 GBP', 123456], ['1.234 €', 123400], ['\u2212150,00', -15000], ['\u2013 1.234,56 €', -123456]])
  assert.equal(S.parseTyped(s), c, s);

// Lines added by hand or from a ticket count from the moment they are added, even on the anchor's day; lines added before the start
// balance was read do not. The same export again keeps them; a newer export (whose balance holds the payment) replaces them.
const realNow = Date.now;
let clock = 1000;
Date.now = () => ++clock; // every step its own moment
st = S.empty();
const cash = st.accounts.h1 = { name: 'Cash', cur: 'EUR', anchor: null, txs: {} };
S.addLine(cash, -500, '2026-12-21', 'Before');
S.setStart(cash, 25000, '2026-12-21');
S.addLine(cash, -1250, '2026-12-21', 'Bakker');
assert.equal(S.estimate(cash).cents, 25000 - 1250);
S.addLine(cash, 1000, '2026-12-20', 'Back-dated'); // added after the start balance: counts
assert.equal(S.estimate(cash).cents, 25000 - 1250 + 1000);
S.add(st, one(crelan));
const cre = st.accounts.BE91103012345676;
S.addLine(cre, -700, '2026-12-18', 'Ticket');
assert.equal(S.estimate(cre).cents, 47815 - 700);
S.add(st, one(crelan));
assert.equal(S.estimate(cre).cents, 47815 - 700);
S.add(st, one(crelan.replace('18/12/2026;-21.85;478.15', '19/12/2026;-10.00;468.15;EUR;Bakker;;Kaartbetaling;;BE91 1030 1234 5676\n18/12/2026;-21.85;478.15')));
assert.equal(S.estimate(cre).cents, 46815);
// A file without a balance column that books a typed ticket: the ticket goes, it counts once; another amount stays.
{
  const acc = st.accounts.h1;
  S.addLine(acc, -2000, '2026-12-22', 'Ticket shop');
  S.addLine(acc, -300, '2026-12-22', 'Ticket bakker');
  const before = S.estimate(acc).cents;
  assert.equal(S.add(st, one('Datum;Bedrag;Omschrijving\n23/12/2026;-20,00;Shop\n'), 'h1'), 1);
  assert.equal(S.estimate(acc).cents, before);
  assert.deepEqual(Object.values(acc.txs).filter(t => t.at).map(t => t.text), ['Before', 'Bakker', 'Back-dated', 'Ticket bakker']);
}

// Monthly bills and income: booked on their day (the 31st on the last day of a shorter month), each day once, counted after the
// anchor; a bank file that reaches that day replaces the monthly copy, so nothing counts twice.
{
  const acc = { name: 'Huis', cur: 'EUR', anchor: null, txs: {} };
  S.setStart(acc, 100000, '2026-12-20');
  S.addMonthly(acc, -80000, 1, 'Huur', '2026-12-21');
  S.addMonthly(acc, 250000, 31, 'Loon', '2026-12-21');
  S.addMonthly(acc, -1000, 21, 'Sport', '2026-12-21'); // due today: books today
  const [huur, loon] = Object.values(acc.monthly);
  assert.deepEqual(Object.values(acc.monthly).map(r => r.next), ['2027-01-01', '2026-12-31', '2026-12-21']);
  assert.equal(S.bookMonthly(acc, '2026-12-21'), 1);
  assert.equal(S.bookMonthly(acc, '2026-12-21'), 0);
  assert.equal(S.estimate(acc).cents, 100000 - 1000);
  assert.equal(S.bookMonthly(acc, '2027-03-01'), 8); // Huur 1/1 1/2 1/3, Loon 31/12 31/1 28/2, Sport 21/1 21/2
  assert.ok(Object.values(acc.txs).some(t => t.text === 'Loon' && t.date === '2027-02-28'));
  assert.deepEqual([huur.next, loon.next], ['2027-04-01', '2027-03-31']);
  assert.equal(S.estimate(acc).cents, 100000 - 3 * 1000 - 3 * 80000 + 3 * 250000);
  S.add({ accounts: { x: acc } }, { account: 'x', cur: 'EUR', txs: [{ key: 'b#1', date: '2027-02-15', cents: -500, text: 'Bakker' }],
    anchor: { date: '2027-02-15', cents: 300000, n: 1 } });
  assert.deepEqual(Object.values(acc.txs).filter(t => t.monthly).map(t => t.date).sort(), ['2027-02-21', '2027-02-28', '2027-03-01']);
  assert.equal(S.estimate(acc).cents, 300000 - 1000 + 250000 - 80000);
}
Date.now = realNow;

// The total on a receipt (text as the phone's OCR gives it).
for (const [text, c] of [
  ['BAKKERIJ DE ZEVEN\nVolkoren brood 3,20\nTaart aardbei 13,85\nTOTAAL EUR 23,45\nBancontact 23,45\nBTW 6% 1,33', 2345],
  ['SUPERMARCHE\nSOUS-TOTAL 11,62\nRemise -1,00\nTOTAL A PAYER 10,62\nEspeces 20,00\nRendu 9,38', 1062],
  ['SUPERMARCHE DU COIN\nPommes lkg 2,99\nSOUS -TOTAL 11,62\nRemise -1,00\nTOTAL A PAYER 10,62', 1062], // as Tesseract read the photo
  ['Shop\nSUBTOTAAL 9,00\nTotaal 8,10', 810],
  ['Baeckerei\nBrezel 0,95\nZwischensumme 4,35\nSUMME EUR 4,35\nGegeben BAR 10,00', 435],
  ['Shop\nItem 2.50\nSubtotal 5.00\nVISA 5.00', 500],
  ['Shop 21.12.26 14:35\nT0TAAL 1.234,56', 123456], // OCR read 0 for O; thousands; a date is no amount
  ['Shop\nItem 3,20\nItem 13,85\nContant 20,00', 2000], // no line names the total: the largest amount
  ['Shop\nSOUS-TOTAL 11 , 62\nRemise 1,00', 1162],
  ['21.12.2026 10:42\nno amount here', NaN],
]) assert.ok(Object.is(S.ticketTotal(text), c), `${text} -> ${S.ticketTotal(text)}`);
// sure: only a total or card line counts; a subtotal or the largest amount is no answer (the app then reads the whole photo too)
assert.equal(S.ticketTotal('Shop\nItem 2.50\nSubtotal 5.00\nVISA 5.00', /* sure = */ true), 500);
assert.ok(Number.isNaN(S.ticketTotal('Shop\nSUBTOTAAL 9,00\nBTW 6% 22,45 1,35', /* sure = */ true)));
assert.deepEqual(S.ticketAmounts('Brood 2,49\nTOTAAL 23,80\nBancontact 23,80\nRemise -1,00\nBTW 6% 22,45 1,35'), [2380, 2245, 249, 135, 100]);

// Where the receipt is: a bright, slanting sheet on a dark table, with a letter on it.
{
  const w = 60, h = 80, g = new Uint8Array(w * h).fill(50);
  for (let y = 10; y < 70; y++) for (let x = 20 + (y >> 4); x < 40 + (y >> 4); x++) g[y * w + x] = 230;
  g[30 * w + 28] = 40;
  const b = S.paperBox(g, w, h);
  assert.deepEqual([b.x, b.y, b.w, b.h, b.rows.length], [20, 10, 24, 60, 60]);
  assert.deepEqual([b.rows[0], b.rows[1], b.rows[30], b.rows[59]], [[24, -1], [1, 18], [3, 20], [24, -1]]); // top and bottom row: all table
  assert.equal(S.paperBox(new Uint8Array(w * h).fill(230), w, h), null); // a close-up: paper everywhere
  assert.equal(S.paperBox(new Uint8Array(w * h).fill(50), w, h), null); // no paper
}

// Every language has every text, of the same kind (text or function).
const I18N = require('../assets/i18n.js');
for (const l in I18N) for (const k of new Set([...Object.keys(I18N.nl), ...Object.keys(I18N[l])]))
  assert.equal(typeof I18N[l][k], typeof I18N.nl[k], `${l}.${k}`);
console.log('core: all checks pass');
