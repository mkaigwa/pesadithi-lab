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

// Pochi la Biashara. The SMS wording below follows real receipts. The statement wording for Pochi rows (other than
// "Funds received from ... to Pochi la Biashara" and the two transfer rows above) is unverified against a real
// statement: these cases check that a stray mention of Pochi is not enough, not that we know every real layout.
test('SMS: a reworded Pochi advert or a sender called Pochi is not Pochi income', () => {
  const r = P.mpesaSms(sms(
    'TK6CYTADLA Confirmed.You have received Ksh2,000.00 from JOHN KAMAU 0712345678 on 26/11/25 at 4:40 PM New M-PESA balance is Ksh2,000.00. Get business payments into your Pochi la Biashara. Dial *334#.',
    'TK6CYTADLB Confirmed.You have received Ksh3,000.00 from POCHI TRADERS LTD on 27/11/25 at 9:10 AM New M-PESA balance is Ksh5,000.00.'
  ));
  assert.equal(r.txs.length, 2);
  assert.equal(r.txs[0].pochi, false, 'advert');
  assert.equal(r.txs[1].pochi, false, 'sender name');
  assert.equal(r.txs[1].party, 'POCHI TRADERS LTD');
});

test('SMS: money received to your Pochi la Biashara is Pochi income', () => {
  const r = P.mpesaSms(sms(
    'TK6CYTADLC Confirmed. You have received Ksh500.00 from AMINA WANJIRU 0711111111 to your Pochi la Biashara on 3/12/25 at 10:00 AM. New Pochi la Biashara balance is Ksh500.00.',
    'TK6CYTADLD Confirmed. You have received Ksh700.00 from AMINA WANJIRU 0711111111 on 4/12/25 at 10:00 AM to your Pochi la Biashara. New Pochi la Biashara balance is Ksh1,200.00.'
  ));
  assert.equal(r.txs[0].pochi, true);
  assert.equal(r.txs[0].party, 'AMINA WANJIRU');
  assert.equal(r.txs[1].pochi, true);
  const nb = P.mpesaSms(sms('TK6CYTADLE Confirmed. You have received Ksh900.00 from AMINA WANJIRU 0711111111 on 5/12/25 at 10:00 AM. New Pochi la Biashara balance is Ksh2,100.00.'));
  assert.equal(nb.txs[0].pochi, true, 'a new Pochi balance means it went into Pochi');
});

test('statement: paying someone else\'s Pochi is spending, and a sender called Pochi is ordinary money in', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - POCHI TRADERS LTD COMPLETED 5,000.00 5,000.00',
    'TAA0000002 2026-01-03 09:00:00 Customer Transfer to 254722222222 - JANE WAMBUI Pochi la Biashara COMPLETED -500.00 4,500.00',
  ].join('\n');
  const r = P.mpesaStatementText(st);
  assert.ok(!r.txs.some((t) => t.type === 'own_transfer'), 'neither row is an internal move');
  assert.ok(!r.txs[0].pochi, 'a sender name is not Pochi income');
  const a = AN.analyse(r.txs, {});
  assert.equal(a.totalIn, 5000);
  assert.equal(a.totalOut, 500, 'paying a vendor\'s Pochi stays in spending');
  assert.notEqual(a.ins[0].category, 'Side hustle (Pochi)');
});

test('SMS: the same confirmation with different spacing counts once', () => {
  const a = 'TIQ5AAAA7S Confirmed. Ksh2,350.00 paid to NAIVAS WESTLANDS. on 26/9/26 at 6:41 PM.New M-PESA balance is Ksh46,830.00. Transaction cost, Ksh0.00.';
  const b = 'TIQ5AAAA7S Confirmed. Ksh2,350.00 paid to NAIVAS WESTLANDS. on 26/9/26 at 6:41 PM. New M-PESA balance is Ksh46,830.00. Transaction cost, Ksh0.00.';
  const r = P.fromMessages(a + '\n\n' + b, 'pasted');
  assert.equal(r.txs.length, 1);
  assert.equal(r.repeats, 1);
  // A Fuliza draw that shares the payment's code is a different kind of record and is kept
  const f = 'TIQ5AAAA7S Confirmed. Fuliza M-PESA amount is Ksh350.00. Access Fee charged Ksh3.50. Total Fuliza M-PESA outstanding amount is Ksh353.50 due on 26/10/26. To check daily charges, Dial *334#';
  assert.equal(P.fromMessages(a + '\n\n' + f, 'pasted').txs.length, 2);
});

test('statement: a reversed payment still costs its charge, unless the charge comes back too', () => {
  const base = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 5,000.00 5,000.00',
    'TAA0000002 2026-01-02 10:00:00 Customer Transfer to 254700000000 - JOHN DOE COMPLETED -1,000.00 4,000.00',
    'TAA0000002 2026-01-02 10:00:00 Customer Transfer of Funds Charge COMPLETED -13.00 3,987.00',
    'TAA0000003 2026-01-03 09:00:00 Reversal of TAA0000002 COMPLETED 1,000.00 4,987.00',
  ];
  let a = AN.analyse(P.mpesaStatementText(base.join('\n')).txs, {});
  assert.equal(a.totalOut, 0, 'the payment is cancelled');
  assert.equal(a.txFees, 13, 'its charge was still paid');
  a = AN.analyse(P.mpesaStatementText(base.concat('TAA0000004 2026-01-03 09:05:00 Reversal of TAA0000002 COMPLETED 13.00 5,000.00').join('\n')).txs, {});
  assert.equal(a.txFees, 0, 'the charge was given back');
  const together = base.slice(0, 3).concat('TAA0000003 2026-01-03 09:00:00 Reversal of TAA0000002 COMPLETED 1,013.00 5,000.00');
  a = AN.analyse(P.mpesaStatementText(together.join('\n')).txs, {});
  assert.equal(a.txFees, 0, 'payment and charge given back in one row');
});

test('statement: a charge given back cancels the charge, not counted as another one', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 5,000.00 5,000.00',
    'TAA0000002 2026-01-02 10:00:00 Customer Transfer to 254700000000 - JOHN DOE COMPLETED -1,000.00 4,000.00',
    'TAA0000002 2026-01-02 10:00:00 Customer Transfer of Funds Charge COMPLETED -13.00 3,987.00',
    'TAA0000003 2026-01-03 09:00:00 Reversal of TAA0000002 COMPLETED 1,000.00 4,987.00',
    'TAA0000004 2026-01-03 09:05:00 Customer Transfer of Funds Charge Reversal COMPLETED 13.00 5,000.00',
  ].join('\n');
  const r = P.mpesaStatementText(st);
  assert.ok(!r.txs.some((t) => t.type === 'fee' && t.receipt === 'TAA0000004'), 'the refund is not a charge');
  assert.equal(AN.analyse(r.txs, {}).txFees, 0);
  // Charge given back without the payment being reversed: the payment stands, the charge does not
  const st2 = st.split('\n').filter((l) => !l.includes('Reversal of')).join('\n');
  const a2 = AN.analyse(P.mpesaStatementText(st2).txs, {});
  assert.equal(a2.txFees, 0);
  assert.equal(a2.totalOut, 1000);
});

// Real Safaricom advert endings seen on ordinary receipts (December 2026). None of them says the money went into Pochi.
test('SMS: five real Pochi advert endings on ordinary receipts are never Pochi income', () => {
  const ads = [
    'Separate personal and business funds through Pochi la Biashara on *334#.',
    'Pay to POCHI TODAY. Click https://bit.ly/plb-pay',
    'Dial *334# & join POCHI LA BIASHARA',
    'Join Pochi la Biashara on *334# NOW & earn 5% commission on Airtime sold!. To reverse, forward this message to 456.',
    'Separate business funds from personal funds with POCHI on *334#.',
  ];
  const codes = ['UAL2K7Q1PA', 'UAL2K7Q1PB', 'UAL2K7Q1PC', 'UAL2K7Q1PD', 'UAL2K7Q1PE'];
  ads.forEach((ad, i) => {
    const rec = `${codes[i]} Confirmed.You have received Ksh1,${i}00.00 from PETER OTIENO 0712345678 on ${i + 2}/12/26 at 11:15 AM New M-PESA balance is Ksh9,${i}00.00. ${ad}`;
    const paid = `${codes[i].slice(0, 9)}Z Confirmed. Ksh250.00 paid to MAMA MBOGA STORES. on ${i + 2}/12/26 at 1:20 PM.New M-PESA balance is Ksh8,${i}50.00. Transaction cost, Ksh0.00. ${ad}`;
    const r = P.mpesaSms(sms(rec, paid));
    assert.equal(r.txs.length, 2, ad);
    assert.equal(r.txs[0].type, 'received', ad);
    assert.equal(r.txs[0].pochi, false, ad);
    assert.equal(r.txs[0].party, 'PETER OTIENO', ad);
    assert.ok(!r.txs.some((t) => t.reversed || t.type === 'reversal'), 'the word "reverse" in an advert is not a reversal: ' + ad);
    assert.equal(r.txs[1].type, 'till', ad);
    const a = AN.analyse(r.txs, {});
    assert.ok(!a.inSources.some((s) => s.source === 'Side hustle (Pochi)'), ad);
    assert.equal(a.totalIn, 1000 + i * 100, ad);
  });
});

test('SMS: a Pochi balance counts only as "New Pochi balance is", not a passing mention', () => {
  const r = P.mpesaSms(sms('UAL2K7Q1PF Confirmed.You have received Ksh800.00 from PETER OTIENO 0712345678 on 8/12/26 at 11:15 AM New M-PESA balance is Ksh9,800.00. Check your New Pochi la Biashara balance on *334#.'));
  assert.equal(r.txs[0].pochi, false);
});

test('statement: money in from a sender with "charge" in the name is money in, not a charge refund', () => {
  const st = [
    'TAA0000001 2026-01-02 09:00:00 Funds received from 254712345678 - SUPERCHARGE LTD COMPLETED 2,000.00 2,000.00',
    'TAA0000002 2026-01-02 10:00:00 Business Payment from 600100 - CHARGE POINT KENYA via API COMPLETED 1,500.00 3,500.00',
    'TAA0000003 2026-01-02 11:00:00 Received from 254733333333 - SUPER CHARGE AUTOS COMPLETED 500.00 4,000.00',
    'TAA0000004 2026-01-02 12:00:00 Customer Transfer to 254700000000 - JOHN DOE COMPLETED -1,000.00 3,000.00',
    'TAA0000004 2026-01-02 12:00:00 Customer Transfer of Funds Charge COMPLETED -13.00 2,987.00',
  ].join('\n');
  const r = P.mpesaStatementText(st);
  assert.ok(!r.txs.some((t) => t.type === 'fee_refund'), 'no charge refund');
  assert.equal(r.txs.slice(0, 3).map((t) => t.type).join(), 'received,received,received');
  const a = AN.analyse(r.txs, {});
  assert.equal(a.totalIn, 4000);
  assert.equal(a.txFees, 13, 'the real charge still counts');
});

// SMS reversals follow 15 real ones (2021 to 2026): the reversal has its own code and names the original; the charge
// is not given back. Codes, names and amounts below are made up.
const SMS_PAY = [
  'UAB3QX7K1M Confirmed.You have received Ksh5,000.00 from JANE DOE 0712345678 on 2/1/26 at 9:00 AM New M-PESA balance is Ksh5,000.00.',
  'UAB3QX9P2N Confirmed. Ksh1,000.00 sent to JOHN DOE 0700000000 on 2/1/26 at 10:00 AM. New M-PESA balance is Ksh3,987.00. Transaction cost, Ksh13.00. Amount you can transact within the day is 498,000.00.',
];
const SMS_BACK = 'UAC7RZ4T8B confirmed. Reversal of transaction UAB3QX9P2N has been successfully reversed on 3/1/26 at 9:00 AM and Ksh1,000.00 is credited to your M-PESA account. New M-PESA account balance is Ksh4,987.00.';

test('SMS: a reversed payment (money credited back) is cancelled, but its charge still counts', () => {
  const r = P.mpesaSms(sms(...SMS_PAY, SMS_BACK));
  const rv = r.txs.find((t) => t.type === 'reversal');
  assert.equal(rv.id, 'UAC7RZ4T8B', 'the reversal has its own code');
  assert.equal(rv.ref, 'UAB3QX9P2N', 'and names the original');
  assert.equal(rv.moneyDir, 'in');
  assert.equal(rv.amt, 1000);
  assert.equal(rv.bal, 4987, 'reads "New M-PESA account balance is"');
  assert.equal(rv.ts, '2026-01-03T09:00:00');
  assert.ok(r.txs.find((t) => t.id === 'UAB3QX9P2N').reversed);
  const a = AN.analyse(r.txs, {});
  assert.equal(a.totalIn, 5000);
  assert.equal(a.totalOut, 0, 'the payment is cancelled');
  assert.equal(a.txFees, 13, 'its charge was not given back');
  assert.equal(a.feesTotal, 13);
  assert.equal(a.feeMonths.find((m) => m.month === '2026-01').transaction, 13);
  assert.equal(a.daily[a.daily.length - 1].balance, 4987);
});

test('SMS: a reversal that takes money back (debited from) cancels the money received', () => {
  const r = P.mpesaSms(sms(
    SMS_PAY[0],
    'UAD5HM2W6C Confirmed. Reversal of transaction UAB3QX7K1M has been successfully reversed on 2/1/26 at 4:30 PM and Ksh5,000.00 is debited from your M-PESA account. New M-PESA account balance is Ksh0.00.'
  ));
  const rv = r.txs.find((t) => t.type === 'reversal');
  assert.equal(rv.moneyDir, 'out');
  assert.equal(rv.ref, 'UAB3QX7K1M');
  assert.equal(rv.bal, 0);
  assert.ok(r.txs.find((t) => t.id === 'UAB3QX7K1M').reversed);
  const a = AN.analyse(r.txs, {});
  assert.equal(a.totalIn, 0, 'money taken back is not income');
  assert.equal(a.txFees, 0);
  // A reversal never cancels a record going the same way as the money it moves
  const odd = P.mpesaSms(sms(SMS_PAY[0], SMS_BACK.replace('UAB3QX9P2N', 'UAB3QX7K1M')));
  assert.ok(!odd.txs.find((t) => t.id === 'UAB3QX7K1M').reversed, 'money credited back cannot cancel money received');
});

test('a reversed payment costs the same in a statement and in SMS', () => {
  const st = [
    'UAB3QX7K1M 2026-01-02 09:00:00 Funds received from 254712345678 - JANE DOE COMPLETED 5,000.00 5,000.00',
    'UAB3QX9P2N 2026-01-02 10:00:00 Customer Transfer to 254700000000 - JOHN DOE COMPLETED -1,000.00 4,000.00',
    'UAB3QX9P2N 2026-01-02 10:00:00 Customer Transfer of Funds Charge COMPLETED -13.00 3,987.00',
    'UAC7RZ4T8B 2026-01-03 09:00:00 Reversal of UAB3QX9P2N COMPLETED 1,000.00 4,987.00',
  ].join('\n');
  const s = AN.analyse(P.mpesaStatementText(st).txs, {}), m = AN.analyse(P.mpesaSms(sms(...SMS_PAY, SMS_BACK)).txs, {});
  for (const k of ['totalIn', 'totalOut', 'txFees', 'feesTotal']) assert.equal(s[k], m[k], k);
});

test('SMS: reversing a payment part-paid by Fuliza keeps the Fuliza draw and its access fee', () => {
  const r = P.mpesaSms(sms(
    'UAB3QX7K1M Confirmed.You have received Ksh500.00 from JANE DOE 0712345678 on 2/1/26 at 9:00 AM New M-PESA balance is Ksh500.00.',
    'UAE2KD8F4Q Confirmed. Ksh1,000.00 sent to JOHN DOE 0700000000 on 2/1/26 at 10:00 AM. New M-PESA balance is Ksh0.00. Transaction cost, Ksh13.00.',
    'UAE2KD8F4Q Confirmed. Fuliza M-PESA amount is Ksh513.00. Access Fee charged Ksh5.13. Total Fuliza M-PESA outstanding amount is Ksh518.13 due on 1/2/26. To check daily charges, Dial *334#',
    'UAF6NP3V9D confirmed. Reversal of transaction UAE2KD8F4Q has been successfully reversed on 3/1/26 at 9:00 AM and Ksh1,000.00 is credited to your M-PESA account. New M-PESA account balance is Ksh1,000.00.'
  ));
  assert.ok(r.txs.find((t) => t.type === 'sent').reversed, 'the payment is cancelled');
  const draw = r.txs.find((t) => t.type === 'credit_draw');
  assert.ok(draw && !draw.reversed, 'the Fuliza draw stays');
  const a = AN.analyse(r.txs, {});
  assert.equal(a.totalOut, 0);
  assert.equal(a.txFees, 13, 'the payment charge is kept');
  assert.equal(a.draws.length, 1);
  assert.equal(a.creditDrawn, 513);
  assert.equal(a.accessFees, 5.13, 'the access fee stays Fuliza');
  assert.equal(a.creditDays > 0, true);
});
