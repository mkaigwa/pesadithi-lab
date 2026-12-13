// Demo-story tests: the headline figures for every demo file, checked against a saved snapshot.
// If a change moves a figure on purpose, check the new number by hand, then refresh the snapshot:
//   UPDATE_SNAPSHOT=1 npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { load, demo, APP } = require('./load');
const { pdfText } = require('./pdf-text');

const { parse: P, analyse: AN } = load();
const SNAP = path.join(__dirname, 'demo-figures.json');

const figures = (r) => {
  const a = AN.analyse(r.txs, {});
  const k = (x) => Math.round(x);
  return {
    unread: r.skipped.length, transactions: a.txCount, days: a.nDays,
    money_in: k(a.totalIn), money_out: k(a.totalOut),
    transaction_fees: k(a.txFees), fuliza_access_fees: k(a.accessFees), fuliza_daily_charges: k(a.dailyCharges),
    loans: a.loans.length, loan_cost: k(a.loanCost), price_paid: k(a.feesTotal),
  };
};

async function stories() {
  return {
    'statement pdf': figures(P.mpesaStatementText(await pdfText(path.join(APP, 'demo', 'demo-mpesa-statement.pdf'), '123456'))),
    'sms json': figures(P.fromMessages(demo('demo-mpesa-sms.json'), 'demo-mpesa-sms.json')),
    'sms text': figures(P.fromMessages(demo('demo-mpesa-sms.txt'), 'demo-mpesa-sms.txt')),
    'mtn momo': figures(P.fromMessages(demo('demo-mtn-momo-uganda.txt'), 'demo-mtn-momo-uganda.txt')),
    'airtel money': figures(P.fromMessages(demo('demo-airtel-money.txt'), 'demo-airtel-money.txt')),
  };
}

test('demo stories match the saved figures', async () => {
  const now = await stories();
  if (process.env.UPDATE_SNAPSHOT || !fs.existsSync(SNAP)) fs.writeFileSync(SNAP, JSON.stringify(now, null, 2) + '\n');
  assert.deepEqual(now, JSON.parse(fs.readFileSync(SNAP, 'utf8')));
});

test('the statement and the SMS tell the same story for the same person', async () => {
  // Amani's demo statement and SMS cover the same year. The statement cannot see Fuliza daily charges
  // (no outstanding balance on statement rows), so those are left out of the comparison.
  const s = await stories();
  for (const key of ['transactions', 'money_in', 'money_out', 'transaction_fees', 'fuliza_access_fees', 'loans', 'loan_cost']) {
    assert.equal(s['statement pdf'][key], s['sms json'][key], key);
  }
});
