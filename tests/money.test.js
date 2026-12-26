// Money-figure tests: each case is small enough to check by hand.
// Run from the repo root: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const { parse: P, analyse: AN } = load();
const sms = (...texts) => texts.map((text) => ({ ts: null, sender: '', text }));

test('a statement charge is counted once, not twice', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 10,000.00 10,000.00',
    'TAA0000002 2026-01-05 10:00:00 Pay Bill to 888880 - KPLC PREPAID Acc. 123 COMPLETED -1,000.00 9,000.00',
    'TAA0000002 2026-01-05 10:00:00 Pay Bill Charge COMPLETED -23.00 8,977.00',
  ].join('\n');
  const a = AN.analyse(P.mpesaStatementText(st).txs, {});
  assert.equal(a.txFees, 23);
  assert.equal(a.feeMonths[0].transaction, 23);
  assert.equal(a.totalOut, 1000);
});

test('a charge with no parent row in the data still counts', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 10,000.00 10,000.00',
    'TAA0000009 2026-01-05 10:00:00 Pay Bill Charge COMPLETED -23.00 9,977.00',
  ].join('\n');
  const a = AN.analyse(P.mpesaStatementText(st).txs, {});
  assert.equal(a.txFees, 23);
});

test('Fuliza owed before the period is not counted as daily charges', () => {
  // KES 90 was already owed when the data starts: 500 + 5 fee + 90 = 595
  const r = P.mpesaSms(sms(
    'TAB0000001 Confirmed. Fuliza M-PESA amount is Ksh500.00. Access Fee charged Ksh5.00. Total Fuliza M-PESA outstanding amount is Ksh595.00 due on 2/11/26. ',
    'TAB0000001 Confirmed. Ksh500.00 paid to JAVA HOUSE. on 3/10/26 at 9:48 PM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.',
  ));
  const a = AN.analyse(r.txs, {});
  assert.equal(a.dailyCharges, 0);
  assert.equal(a.creditFees, 5);
});

test('Fuliza daily charges between two observed balances are still counted', () => {
  // first draw: owed 505. Second draw of 200 + 2 fee: 505 + 202 = 707, shown as 712, so 5 accrued
  const r = P.mpesaSms(sms(
    'TAB0000001 Confirmed. Fuliza M-PESA amount is Ksh500.00. Access Fee charged Ksh5.00. Total Fuliza M-PESA outstanding amount is Ksh505.00 due on 2/11/26. ',
    'TAB0000001 Confirmed. Ksh500.00 paid to JAVA HOUSE. on 3/10/26 at 9:48 PM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.',
    'TAB0000002 Confirmed. Fuliza M-PESA amount is Ksh200.00. Access Fee charged Ksh2.00. Total Fuliza M-PESA outstanding amount is Ksh712.00 due on 9/11/26. ',
    'TAB0000002 Confirmed. Ksh200.00 paid to JAVA HOUSE. on 10/10/26 at 9:48 PM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.',
  ));
  const a = AN.analyse(r.txs, {});
  assert.equal(a.dailyCharges, 5);
});

test('an M-Shwari loan repaid in parts shows its full cost', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 M-Shwari Loan COMPLETED 1,000.00 1,000.00',
    'TAA0000002 2026-01-10 09:00:00 M-Shwari Loan Repayment COMPLETED -500.00 500.00',
    'TAA0000003 2026-01-20 09:00:00 M-Shwari Loan Repayment COMPLETED -575.00 0.00',
  ].join('\n');
  const a = AN.analyse(P.mpesaStatementText(st).txs, {});
  assert.equal(a.loans.length, 1);
  assert.equal(a.loans[0].cost, 75);
});

test('an outgoing statement reversal cancels the money it reverses', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 5,000.00 5,000.00',
    'TAA0000002 2026-01-02 10:00:00 Pay Bill to 888880 - KPLC PREPAID Acc. 123 COMPLETED -100.00 4,900.00',
    'TAA0000003 2026-01-03 09:00:00 Reversal of TAA0000001 COMPLETED -5,000.00 -100.00',
  ].join('\n');
  const r = P.mpesaStatementText(st);
  assert.ok(!r.txs.some((t) => t.type === 'other'), 'reversal must not become spending');
  const a = AN.analyse(r.txs, {});
  assert.equal(a.totalIn, 0);
  assert.equal(a.totalOut, 100);
});

test('an incoming statement reversal cancels the payment it names', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 5,000.00 5,000.00',
    'TAA0000002 2026-01-02 10:00:00 Customer Transfer to 254700000000 - JOHN DOE COMPLETED -300.00 4,700.00',
    'TAA0000003 2026-01-02 11:00:00 Customer Transfer to 254700000001 - MARY DOE COMPLETED -300.00 4,400.00',
    'TAA0000004 2026-01-03 09:00:00 Reversal of TAA0000002 COMPLETED 300.00 4,700.00',
  ].join('\n');
  const r = P.mpesaStatementText(st);
  const john = r.txs.find((t) => t.receipt === 'TAA0000002');
  const mary = r.txs.find((t) => t.receipt === 'TAA0000003');
  assert.equal(john.reversed, true, 'the named payment is reversed');
  assert.ok(!mary.reversed, 'the more recent same-amount payment is left alone');
});

test('JSON exports with epoch-millisecond dates get real timestamps', () => {
  const raw = JSON.stringify([{ date: 1767258000000, address: 'MTN', body: 'You have received 50,000 UGX from JOHN OKELLO. Your new balance: 60,000 UGX. Financial Transaction Id: 123.' }]);
  const r = P.fromMessages(raw, 'x');
  assert.equal(r.txs.length, 1);
  assert.match(r.txs[0].ts, /^2026-01-0[12]T\d\d:\d\d:\d\d$/);
});

test('an SMS with no date is listed as unread, not silently dropped', () => {
  const r = P.mpesaSms(sms(
    'TAB0000001 Confirmed. Fuliza M-PESA amount is Ksh500.00. Access Fee charged Ksh5.00. Total Fuliza M-PESA outstanding amount is Ksh505.00 due on 2/11/26. ',
  ));
  assert.equal(r.txs.length, 0);
  assert.equal(r.skipped.length, 1);
  assert.match(r.skipped[0], /no date/i);
});

test('a Fuliza draw takes the date of its paired payment, even when pasted after another message', () => {
  const r = P.mpesaSms(sms(
    'TAC0000001 Confirmed. Ksh100.00 paid to JAVA HOUSE. on 3/10/26 at 9:48 PM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.',
    'TAC0000002 Confirmed. Fuliza M-PESA amount is Ksh500.00. Access Fee charged Ksh5.00. Total Fuliza M-PESA outstanding amount is Ksh505.00 due on 2/11/26. ',
    'TAC0000002 Confirmed. Ksh500.00 paid to KPLC PREPAID for account 123 on 7/10/26 at 8:00 AM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.',
  ));
  const draw = r.txs.find((t) => t.type === 'credit_draw');
  assert.equal(draw.ts.slice(0, 10), '2026-10-07');
});

test('analyse does not change the transactions it is given', () => {
  const tx = [
    { id: 'a', ts: '2026-01-01T10:00:00', amt: 10, dir: 'out', type: 'till', party: 'JAVA HOUSE', cur: 'KES' },
    { id: 'b', ts: '2026-01-02T10:00:00', amt: 10, dir: 'in', type: 'received', party: 'X', cur: 'KES' },
  ];
  const before = JSON.stringify(tx);
  AN.analyse(tx, {});
  assert.equal(JSON.stringify(tx), before);
});

test('a chama counts as savings by default, not spending', () => {
  const { merchants: M } = load();
  assert.ok(M.SAVINGS_AREAS.includes('Chama or savings group'), 'people sorted into the chama area are saving');
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 10,000.00 10,000.00',
    'TAA0000002 2026-01-05 10:00:00 Pay Bill to 555555 - UMOJA CHAMA Acc. 12 COMPLETED -2,000.00 8,000.00',
  ].join('\n');
  const a = AN.analyse(P.mpesaStatementText(st).txs, {});
  assert.equal(a.ownOut, 2000, 'chama contribution is own money');
  assert.equal(a.spend, 0, 'and not spending');
});

test('statement: customer money into Pochi is side-hustle income', () => {
  const st = 'TAA0000001 2026-01-02 09:00:00 Funds received from 254711111111 - AMINA WANJIRU to Pochi la Biashara COMPLETED 1,850.00 1,850.00';
  const a = AN.analyse(P.mpesaStatementText(st).txs, {});
  assert.equal(a.totalIn, 1850);
  assert.equal(a.ins[0].category, 'Side hustle (Pochi)');
});

test('statement and SMS: moving money between Pochi and M-PESA is neither income nor spending', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254711111111 - AMINA WANJIRU to Pochi la Biashara COMPLETED 3,000.00 3,000.00',
    'TAA0000002 2026-01-03 09:00:00 Pochi la Biashara to M-PESA Transfer COMPLETED 3,000.00 3,000.00',
    'TAA0000003 2026-01-04 09:00:00 M-PESA to Pochi la Biashara Transfer COMPLETED -500.00 2,500.00',
  ].join('\n');
  const a = AN.analyse(P.mpesaStatementText(st).txs, {});
  assert.equal(a.totalIn, 3000, 'counted once, when the customer paid');
  assert.equal(a.totalOut, 0);
  const r = P.mpesaSms(sms('TJX7G9HA2M Confirmed. Ksh3,000.00 moved from Pochi la Biashara to M-PESA on 4/10/26 at 8:05 AM. New M-PESA balance is Ksh3,000.00.'));
  assert.equal(r.txs[0].type, 'own_transfer');
});

test('SMS: the Pochi advert at the end of an ordinary receipt does not make it a Pochi payment', () => {
  const r = P.mpesaSms(sms('TK6CYTADLH Confirmed.You have received Ksh148,250.00 from Equity Bulk Account 300600 on 26/11/25 at 4:40 PM New M-PESA balance is Ksh148,250.00. Separate personal and business funds through Pochi la Biashara on *334#.'));
  assert.equal(r.txs[0].pochi, false);
});
