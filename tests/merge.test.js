// Several statements merged into one story: overlaps count once, real repeats are kept, gaps are named.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { load, APP } = require('./load');
const { pdfText } = require('./pdf-text');
const { parse: P, analyse: AN } = load();
const plain = (x) => JSON.parse(JSON.stringify(x));
const figures = (r) => { const a = AN.analyse(r.txs, {}); return [a.txCount, a.nDays, a.totalIn, a.totalOut, a.txFees, a.creditFees, a.loanCost, a.creditDays].map((x) => Math.round(x * 100) / 100); };
const text = () => pdfText(path.join(APP, 'demo', 'demo-mpesa-statement.pdf'), '123456');

test('one statement cut in two overlapping halves gives the same story as the whole', async () => {
  const rows = P.statementRows(await text()), whole = figures(P.mpesaStatementRows(rows.map((r) => ({ ...r }))));
  const early = rows.filter((r) => r.time < '2026-06-15'), late = rows.filter((r) => r.time >= '2026-04-01');
  assert.ok(early.length + late.length > rows.length);
  for (const order of [[early, late], [late, early]]) {
    const m = P.mergeStatementRows(order.map((l) => l.map((r) => ({ ...r }))));
    assert.equal(m.rows.length, rows.length);
    assert.equal(m.repeats, early.length + late.length - rows.length);
    assert.deepEqual(figures(P.mpesaStatementRows(m.rows)), whole);
  }
});

test('the same statement chosen twice changes nothing', async () => {
  const rows = P.statementRows(await text());
  const m = P.mergeStatementRows([rows, rows.map((r) => ({ ...r }))]);
  assert.equal(m.rows.length, rows.length);
});

test('a row that repeats inside one file is kept', () => {
  const r = { receipt: 'AAAAAAAAAA', time: '2026-01-01 10:00:00', paidIn: 0, withdrawn: 5, balance: 10, status: 'COMPLETED', details: 'x' };
  assert.equal(P.mergeStatementRows([[r, { ...r }], [{ ...r }]]).rows.length, 2);
});

test('gaps between statements are named, and touching ones are not', () => {
  assert.deepEqual(plain(P.statementGaps([{ from: '2025-01-01', to: '2025-12-31' }, { from: '2023-01-01', to: '2023-12-31' }])), [{ from: '2023-12-31', to: '2025-01-01' }]);
  assert.deepEqual(plain(P.statementGaps([{ from: '2024-01-01', to: '2024-06-30' }, { from: '2024-07-01', to: '2024-12-31' }])), []);
});

test('the header gives the dates and the number, however the number is written', async () => {
  const t = await text();
  assert.deepEqual(plain(P.statementSpan(t, [])), { from: '2025-11-01', to: '2026-11-14' });
  assert.equal(P.statementNumber(t), '700000000');
  assert.equal(P.statementNumber('Mobile Number: 254712345678 Email'), P.statementNumber('Mobile Number 0712 345 678  Statement'));
});

test('the same M-PESA SMS pasted twice counts once', () => {
  const sms = 'TIQ5AAAA7S Confirmed. Ksh2,350.00 paid to NAIVAS WESTLANDS. on 26/9/26 at 6:41 PM.New M-PESA balance is Ksh46,830.00. Transaction cost, Ksh0.00.';
  const r = P.fromMessages(sms + '\n\n' + sms, 'pasted');
  assert.equal(r.txs.length, 1); assert.equal(r.repeats, 1);
});
test('names keep their apostrophes and bank initials', () => {
  assert.equal(P.titleCase("NYONG'O-KIPLAGAT"), "Nyong'o-Kiplagat"); assert.equal(P.titleCase("NG'ANG'A WAITHERA"), "Ng'ang'a Waithera"); assert.equal(P.titleCase('KPLC PREPAID'), 'KPLC Prepaid');
});
