/* Pesadithi Lab: parsers. Everything runs in the browser; nothing is sent anywhere.
   Output: a list of transactions in one shape, whatever the source.
   { id, ts:'YYYY-MM-DDTHH:MM:SS', amt, dir:'in'|'out'|'none', type, party, account, fee, bal, cur, src, provider }
*/
(function () {
  const P = {};
  const num = (s) => (s == null ? null : parseFloat(String(s).replace(/[,\s]/g, '').replace(/\.$/, '')));
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, mo, d, h, mi, s) => `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s || 0)}`;
  const year4 = (y) => (y < 100 ? 2000 + y : y);

  // "13/11/26 at 6:18 PM", "16/1/26 1:37 PM"
  function dateFromText(t) {
    let m = t.match(/on (\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*(?:at\s*)?(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (m) {
      let h = +m[4] % 12; if (/pm/i.test(m[6])) h += 12;
      return iso(year4(+m[3]), +m[2], +m[1], h, +m[5], 0);
    }
    m = t.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) return iso(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0));
    m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
    if (m) {
      let h = +m[4]; if (m[6]) { h = h % 12; if (/pm/i.test(m[6])) h += 12; }
      return iso(year4(+m[3]), +m[2], +m[1], h, +m[5], 0);
    }
    return null;
  }
  P.dateFromText = dateFromText;
  const cleanParty = (s) => (s || '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
  const PHONE = /(?:\+?\b(?:254|255|256|250|233|260|237|225|234|265)\d{8,10}\b|\b0[1-9]\d{8}\b|\b0?[17]\d{8}\b|\b\d{2,6}\*{2,}\d{2,4}\b|\(\+?\d{9,13}\))/g;
  const stripPhone = (s) => cleanParty((s || '').replace(PHONE, '').replace(/\(\s*\)/g, ''));
  const hasPhone = (s) => { PHONE.lastIndex = 0; return PHONE.test(s || ''); };
  P.hasPhone = hasPhone; P.stripPhone = stripPhone;

  /* ---------- Split raw input into messages ---------- */
  // JSON exports write dates as epoch milliseconds (number or digits) or as text like '2026-01-02 09:00:00'
  const jsonDate = (v) => {
    if (v == null || v === '') return null;
    if (/^\d{12,13}$/.test(String(v))) { const d = new Date(+v); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()); }
    const s = String(v).replace(' ', 'T').slice(0, 19);
    return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s) ? s : null;
  };

  P.splitMessages = function (input, name) {
    const text = input.trim();
    if (!text) return [];
    if (text[0] === '[' || text[0] === '{') {
      try {
        let j = JSON.parse(text); if (!Array.isArray(j)) j = j.messages || j.data || [];
        return j.filter((m) => m && (m.text || m.body)).map((m) => ({ ts: jsonDate(m.date), sender: m.sender || m.address || '', text: String(m.text || m.body) }));
      } catch (e) { /* fall through to text */ }
    }
    if (/<smses|<sms\s/i.test(text.slice(0, 2000))) {
      const doc = new DOMParser().parseFromString(text, 'text/xml');
      const out = [];
      doc.querySelectorAll('sms').forEach((n) => {
        const ms = +n.getAttribute('date');
        let ts = null;
        if (ms) { const d = new Date(ms); ts = iso(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()); }
        if (n.getAttribute('type') === '2') return; // sent by the user, not a confirmation
        out.push({ ts, sender: n.getAttribute('address') || '', text: n.getAttribute('body') || '' });
      });
      return out;
    }
    // Plain pasted text: split on blank lines, then on message starters inside long blocks
    const starters = /(?=\b[A-Z0-9]{10}\s*[Cc]onfirmed)|(?=Loan processed\.)|(?=Dear Customer,)|(?<![Cc]onfirmed\.\s?)(?=You have (?:received|sent|withdrawn) )|(?=Payment of [A-Z]{3})/;
    const blocks = text.split(/\n\s*\n/);
    const out = [];
    blocks.forEach((b) => b.split(starters).forEach((p) => { p = p.trim(); if (p.length > 15) out.push({ ts: null, sender: '', text: p }); }));
    return out;
  };

  /* ---------- Provider detection ---------- */
  P.detect = function (msgs) {
    const sample = msgs.slice(0, 400).map((m) => m.sender + ' ' + m.text).join('\n');
    const score = {
      mpesa: (sample.match(/M-PESA|Fuliza|M-Shwari|Mshwari|Ksh[\d ]/gi) || []).length,
      mtn: (sample.match(/\bMoMo\b|MTN|Financial Transaction Id|UGX|GHS|RWF|ZMW|XAF/gi) || []).length,
      airtel: (sample.match(/Airtel Money/gi) || []).length * 3
    };
    return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  };

  /* ---------- M-PESA SMS ---------- */
  const A = 'Ksh ?([\\d,]+\\.\\d\\d)';
  P.mpesaSms = function (msgs) {
    const txs = [], skipped = [], byCode = {};
    let lastTs = null;
    const tc = (t) => { const m = t.match(/Transaction cost,? ?Kshs? ?([\d,]+\.\d\d)/); return m ? num(m[1]) : 0; };
    // "New M-PESA balance is Ksh..." on most receipts; "New M-PESA account balance is Ksh..." on reversals
    const bl = (t) => { const m = t.match(/M-PESA (?:account )?balance is ?Ksh ?([\d,]+\.\d\d)/i) || t.match(/M-PESA (?:account )?balance is ([\d,]+\.\d\d)/i); return m ? num(m[1]) : null; };
    msgs.forEach((m, i) => {
      const t = m.text.replace(/\s+/g, ' ').trim();
      const sender = (m.sender || '').toLowerCase();
      if (sender && !/m-?pesa|m-?shwari|fuliza|safaricom|^$/.test(sender) && !/M-PESA|Fuliza|M-Shwari/.test(t)) return;
      const cm = t.match(/^([A-Z0-9]{10})\s*[Cc]onfirmed/);
      const code = cm ? cm[1] : null;
      // Code-less follow-ons (e.g. 'used to fully pay your outstanding Fuliza') arrive right after the message that
      // triggered them, so they borrow its time. Coded messages wait for their paired code in the second pass.
      let ts = dateFromText(t) || (code && byCode[code]) || m.ts || (code ? null : lastTs);
      if (code && ts) byCode[code] = byCode[code] || ts;
      const base = { id: code || 'm' + i, ts, src: 'sms', provider: 'M-PESA', cur: 'KES', fee: 0, bal: bl(t), account: null, party: null };
      let r;
      if ((r = t.match(/Fuliza M-P[Ee][Ss][Aa] amount is Ksh ?([\d,.]+?)\.?\s+(?:Access )?(?:Fee|Interest) charged Ksh ?([\d,.]+?)\.?\s+Total Fuliza M-P[Ee][Ss][Aa] outstanding amount is Ksh ?([\d,.]+?)\.?\s/))) {
        txs.push({ ...base, type: 'credit_draw', dir: 'none', amt: num(r[1]), fee: num(r[2]), outstanding: num(r[3]), party: 'Fuliza', bal: null });
      } else if ((r = t.match(/Ksh ?([\d,]+\.\d\d) from your M-PESA has been used to (fully|partially) pay your outstanding Fuliza/i))) {
        txs.push({ ...base, type: 'credit_repay', dir: 'none', amt: num(r[1]), full: r[2] === 'fully', party: 'Fuliza' });
      } else if ((r = t.match(/M-Shwari loan has been approved .*?Ksh ?([\d,]+\.\d\d)/i))) {
        txs.push({ ...base, type: 'loan_in', dir: 'none', amt: num(r[1]), party: 'M-Shwari' });
      } else if ((r = t.match(/Loan processed\. Your (?:total )?loan balance of Ksh\.? ?([\d,]+(?:\.\d\d)?) is due on (\d{2})\/(\d{2})\/(\d{2,4}).*?(?:fee of Ksh ?([\d,]+(?:\.\d\d)?)|Facility fees charged is Ksh ?([\d,]+(?:\.\d\d)?))/i))) {
        const ex = t.match(/excise duty of Ksh\.? ?([\d,]+(?:\.\d\d)?)/i);
        txs.push({ ...base, type: 'loan_terms', dir: 'none', amt: num(r[1]), due: iso(year4(+r[4]), +r[3], +r[2], 0, 0, 0), facility: num(r[5] || r[6]), excise: ex ? num(ex[1]) : 0, party: 'M-Shwari' });
      } else if ((r = t.match(/applied a rollover fee of Ksh ?([\d,]+(?:\.\d\d)?)/i))) {
        txs.push({ ...base, type: 'loan_rollover', dir: 'none', amt: num(r[1]), party: 'M-Shwari', fee: num(r[1]) });
      } else if ((r = t.match(/Loan of Ksh ?([\d,]+\.\d\d) repaid from (?:your )?M-PESA/i))) {
        txs.push({ ...base, type: 'loan_repay', dir: 'none', amt: num(r[1]), party: 'M-Shwari', cleared: /Loan balance is Ksh ?0\.00|repaid in full/i.test(t) });
      } else if ((r = t.match(new RegExp(A + ' moved from (Pochi la Biashara|M-PESA) to (Pochi la Biashara|M-PESA)', 'i')))) {
        // Moving money between your own Pochi and M-PESA wallets: not income, not spending
        txs.push({ ...base, type: 'own_transfer', dir: 'none', amt: num(r[1]), party: 'Pochi la Biashara' });
      } else if ((r = t.match(new RegExp('received ' + A + ' from (.+?) on \\d', 'i')))) {
        // Pochi income only when the receipt says the money went into your Pochi: "... to your Pochi la Biashara",
        // straight after the sender or straight after the date. Any other mention (Safaricom's advert at the end of
        // ordinary receipts, however it is worded, or a sender called "POCHI TRADERS") says nothing about where it went.
        const pochiEnd = /\s+(?:to|into|in) your Pochi(?: la Biashara)?$/i;
        const pochiAfterDate = /\bon \d{1,2}\/\d{1,2}\/\d{2,4}\s*(?:at\s*)?\d{1,2}:\d{2}\s*[AP]M\.?\s*(?:to|into|in) your Pochi\b/i;
        // A receipt that reports a new Pochi balance also went into Pochi (some may say only that)
        const raw = r[2].replace(pochiEnd, ''); txs.push({ ...base, type: 'received', dir: 'in', amt: num(r[1]), party: stripPhone(raw), person: hasPhone(raw), pochi: pochiEnd.test(r[2]) || pochiAfterDate.test(t) || /New Pochi(?: la Biashara)? balance is\b/i.test(t) });
      } else if ((r = t.match(new RegExp(A + ' (sent|paid) to (.+?)(?: for account (.+?))? on \\d', 'i')))) {
        const raw = r[3]; const kind = r[2] === 'paid' ? 'till' : r[4] ? 'paybill' : 'sent';
        txs.push({ ...base, type: kind, dir: 'out', amt: num(r[1]), party: stripPhone(raw), account: r[4] || null, fee: tc(t), person: kind === 'sent' || (kind === 'till' && hasPhone(raw)) });
      } else if ((r = t.match(new RegExp('Withdraw ' + A + ' from (.+?) New', 'i')))) {
        txs.push({ ...base, type: 'withdraw', dir: 'out', amt: num(r[1]), party: cleanParty(r[2]).replace(/^\d+\s*-\s*/, ''), fee: tc(t) });
      } else if ((r = t.match(new RegExp('bought ' + A + ' of airtime', 'i')))) {
        txs.push({ ...base, type: 'airtime', dir: 'out', amt: num(r[1]), party: 'Airtime', fee: tc(t) });
      } else if ((r = t.match(new RegExp('transferred to M-Shwari|sent to M-Shwari', 'i'))) && (r = t.match(new RegExp(A)))) {
        txs.push({ ...base, type: 'savings_out', dir: 'none', amt: num(r[1]), party: 'M-Shwari savings' });
      } else if (/reversal|reversed/i.test(t) && code) {
        // "NEWCODE Confirmed. Reversal of transaction OLDCODE has been successfully reversed on 3/2/26 at 4:10 PM and
        // Ksh1,000.00 is credited to your M-PESA account. New M-PESA account balance is Ksh..." Money comes back
        // ("credited to") when a payment of yours is reversed; it is taken back ("debited from") when someone who sent
        // you money reverses it. The charge on a reversed payment is not given back, and no SMS says it is.
        const a = t.match(new RegExp(A)); const ref = t.match(/Reversal of transaction ([A-Z0-9]{10})/i);
        const moneyDir = /\bdebited from\b/i.test(t) ? 'out' : /\bcredited to\b/i.test(t) ? 'in' : null;
        txs.push({ ...base, type: 'reversal', dir: 'none', moneyDir, amt: a ? num(a[1]) : 0, party: 'Reversal', ref: ref && ref[1] !== code ? ref[1] : null });
      } else {
        if (/Ksh ?[\d,]+\.\d\d/.test(t) && /Confirmed|received|sent|paid|withdraw/i.test(t) && !/^Dear Customer|Pay your loan|loan limit|cashback|Did you know|Hongera|Congratulations/i.test(t)) skipped.push(t.slice(0, 160));
        return;
      }
      if (ts) lastTs = ts;
      txs[txs.length - 1]._text = t;
    });
    // Second pass: fill missing timestamps from paired codes
    txs.forEach((x) => { if (!x.ts && byCode[x.id]) x.ts = byCode[x.id]; });
    txs.forEach((x) => { if (!x.ts) skipped.push('(no date) ' + x._text.slice(0, 150)); delete x._text; });
    // A reversal cancels the transaction whose code it names: money back in cancels a payment out, money taken back
    // cancels money in. The cancelled payment's charge stays a charge (analyse.js keeps it as a fee).
    const reversals = txs.filter((x) => x.type === 'reversal' && x.ref);
    txs.forEach((x) => {
      // A Fuliza draw shares the payment's code, but the draw really happened: it stays Fuliza
      if (x.type === 'reversal' || x.type === 'credit_draw') return;
      const rv = reversals.find((y) => y.ref === x.id);
      if (rv && (!rv.moneyDir || x.dir === 'none' || x.dir === (rv.moneyDir === 'in' ? 'out' : 'in'))) x.reversed = true;
    });
    // The same confirmation can arrive twice with different spacing ("PM.New" and "PM. New"). After reading, a repeat
    // of the same M-PESA code, kind and amount is the same payment. Messages without a code are all kept.
    const seen = new Set(); let repeats = 0;
    const kept = txs.filter((x) => {
      if (!x.ts) return false;
      if (!/^[A-Z0-9]{10}$/.test(x.id)) return true;
      const k = x.id + '|' + x.type + '|' + x.amt;
      if (seen.has(k)) { repeats++; return false; }
      seen.add(k); return true;
    });
    return { txs: kept, skipped, repeats };
  };

  /* ---------- M-PESA statement (PDF text or CSV) ---------- */
  P.mpesaStatementText = function (text) { return P.mpesaStatementRows(P.statementRows(text)); };
  P.statementRows = function (text) {
    const t = text.replace(/\s+/g, ' ');
    const re = /([A-Z0-9]{10}) (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}) (.*?) (COMPLETED|FAILED|Completed|Failed|PENDING|Pending) (-?[\d,]+\.\d\d) (?:(-?[\d,]+\.\d\d) )?(-?[\d,]+\.\d\d)((?: (?![A-Z0-9]{10} \d{4}-)[^\s]+){0,4})/g;
    const rows = []; let m;
    while ((m = re.exec(t))) {
      let tail = (m[8] || '').trim();
      // Cut page headers and footers that pdf text extraction glues onto a wrapped detail line
      tail = tail.replace(/\s*(?:\bM-?PESA\b|\bSTATEMENT\b|Customer Name|Mobile Number|Statement Period|\bPage\s+\d|Receipt No|Completion Time|Disclaimer).*$/i, '').trim();
      rows.push({ receipt: m[1], time: m[2], details: (m[3] + (tail && !/\d{4}-/.test(tail) && tail.length < 30 ? (tail.length <= 4 ? '' : ' ') + tail : '')).trim(), status: m[4].toUpperCase(), ...(m[6] !== undefined
        ? { paidIn: num(m[5]), withdrawn: Math.abs(num(m[6])) } // older layout: Paid In and Withdrawn columns
        : num(m[5]) < 0 ? { paidIn: 0, withdrawn: Math.abs(num(m[5])) } : { paidIn: num(m[5]), withdrawn: 0 }), // 2026 layout: one signed amount
        balance: num(m[7]) });
    }
    return rows;
  };
  /* Several statements become one. A row that appears in two files (overlapping months) counts once; a row that repeats
     inside one file is real, so the highest count seen in any single file is kept. */
  P.mergeStatementRows = function (lists) {
    const seen = new Map(), out = []; let repeats = 0;
    lists.forEach((rows) => {
      const here = new Map();
      rows.forEach((r) => {
        const k = [r.receipt, r.time, r.paidIn, r.withdrawn, r.balance, r.status].join('|'), n = (here.get(k) || 0) + 1; here.set(k, n);
        if (n > (seen.get(k) || 0)) { seen.set(k, n); out.push(r); } else repeats++;
      });
    });
    return { rows: out, repeats };
  };
  /* The dates a statement covers, from its header when it says so, otherwise from its rows */
  P.statementSpan = function (text, rows) {
    const M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], iso = (d, m, y) => `${y}-${String(M.indexOf(m.slice(0, 3).toLowerCase()) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
    const h = text.replace(/\s+/g, ' ').match(/Statement Period:?\s*(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]{3,9}),? (\d{4})\s*(?:-|–|to)\s*(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]{3,9}),? (\d{4})/i);
    if (h) { const a = iso(h[1], h[2], h[3]), b = iso(h[4], h[5], h[6]); if (!/-00-/.test(a + b) && a <= b) return { from: a, to: b }; }
    const t = rows.map((r) => r.time.slice(0, 10)).sort(); return t.length ? { from: t[0], to: t[t.length - 1] } : null;
  };
  /* Stretches of more than a week that no statement covers */
  P.statementGaps = function (spans) {
    const s = spans.filter(Boolean).slice().sort((a, b) => (a.from < b.from ? -1 : 1)), gaps = []; let end = null;
    s.forEach((q) => { if (end && (Date.parse(q.from) - Date.parse(end)) / 864e5 > 7) gaps.push({ from: end, to: q.from }); if (!end || q.to > end) end = q.to; }); return gaps;
  };
  P.statementNumber = function (text) { const m = text.replace(/\s+/g, ' ').match(/Mobile Number:?\s*(\+?\d[\d ]{8,15})/i); return m ? m[1].replace(/\D/g, '').replace(/^(?:254|0)/, '').slice(0, 9) : null; };
  P.mpesaStatementCsv = function (text) {
    const rows = d3.csvParse(text);
    const k = (o, re) => o[Object.keys(o).find((x) => re.test(x))];
    return P.mpesaStatementRows(rows.map((o) => ({ receipt: k(o, /receipt/i), time: (k(o, /time|date/i) || '').trim(), details: k(o, /detail/i) || '', status: (k(o, /status/i) || 'COMPLETED').toUpperCase(), paidIn: num(k(o, /paid ?in/i)) || 0, withdrawn: Math.abs(num(k(o, /withdrawn/i)) || 0), balance: num(k(o, /balance/i)) })));
  };
  P.mpesaStatementRows = function (rows) {
    const txs = [], skipped = [];
    // statements list newest first; sort oldest first so balances flow
    rows.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    const feeByReceipt = {};
    rows.forEach((r, i) => {
      if (r.status !== 'COMPLETED') return;
      const d = r.details; const ts = r.time.replace(' ', 'T');
      const amt = r.paidIn || r.withdrawn; const dir = r.paidIn ? 'in' : 'out';
      const base = { id: r.receipt + '-' + i, receipt: r.receipt, ts, amt, src: 'statement', provider: 'M-PESA', cur: 'KES', fee: 0, bal: r.balance, account: null };
      const party = (s) => stripPhone((s || '').replace(/^.*? - /, '').replace(/\s+Acc\.?.*$/i, ''));
      // A charge row with money in is a charge given back (for example "... Charge Reversal"), not another charge
      // "Charge" as a word of its own (not "SUPERCHARGE LTD"), and never in a row that is money received from someone
      const charge = !/^(?:Funds received from|Business Payment from|Received from)\b/i.test(d) && /\bCharge\b|Access Fee/i.test(d);
      if (charge && dir === 'in') { const ref = d.match(/\b(?=[A-Z0-9]*\d)([A-Z0-9]{10})\b/); return txs.push({ ...base, type: 'fee_refund', dir: 'none', ref: ref && ref[1] !== r.receipt ? ref[1] : null, party: 'Charge refund' }); }
      if (charge) { feeByReceipt[r.receipt] = (feeByReceipt[r.receipt] || 0) + amt; txs.push({ ...base, type: 'fee', dir: 'none', party: d.replace(/ Charge.*$/i, ' charge') }); return; }
      if (/OverDraft of Credit Party|Fuliza M-?Pesa.*(?:Draw|Overdraft)/i.test(d)) return txs.push({ ...base, type: 'credit_draw', dir: 'none', party: 'Fuliza' });
      if (/OD Loan Repayment|Overdraw|Fuliza.*Repay/i.test(d)) return txs.push({ ...base, type: 'credit_repay', dir: 'none', party: 'Fuliza' });
      if (/M-?Shwari Loan|KCB M-?PESA Loan|Loan Disbursement/i.test(d)) return txs.push({ ...base, type: dir === 'in' ? 'loan_in' : 'loan_repay', dir: 'none', party: /KCB/i.test(d) ? 'KCB M-PESA' : 'M-Shwari', cleared: null });
      if (/M-?Shwari (Withdraw|Deposit)|Lock Savings|Ziidi|MMF/i.test(d)) return txs.push({ ...base, type: dir === 'in' ? 'savings_in' : 'savings_out', dir: 'none', party: 'Savings' });
      if (/Airtime|Bundle Purchase/i.test(d)) return txs.push({ ...base, type: 'airtime', party: /Bundle/i.test(d) ? 'Data bundles' : 'Airtime', dir });
      if (/Withdrawal At Agent|Agent Withdrawal|Withdraw/i.test(d)) return txs.push({ ...base, type: 'withdraw', dir: 'out', party: party(d) });
      if (/Reversal/i.test(d)) { const ref = d.match(/\b([A-Z0-9]{10})\b/); return txs.push({ ...base, type: 'reversal', dir: 'none', moneyDir: dir, ref: ref && ref[1] !== r.receipt ? ref[1] : null, party: 'Reversal' }); }
      // Pochi la Biashara is the person's side-business wallet. Customer money into it is side-hustle income;
      // moves between Pochi and personal M-PESA are internal (counted once, when the money first came in).
      // Only those explicit wordings count. Any other row that mentions Pochi (paying someone else's Pochi, a sender
      // whose name has Pochi in it) falls through to the ordinary rules below.
      if (/\bPochi(?: la Biashara)? to M-?PESA\b|\bM-?PESA to Pochi\b|\bmoved (?:from|to) (?:your )?Pochi\b/i.test(d)) return txs.push({ ...base, type: 'own_transfer', dir: 'none', party: 'Pochi la Biashara' });
      if (dir === 'in' && /Funds received from|Received from|Business Payment from|Payment from/i.test(d) && /\s(?:to|into|in) (?:your )?Pochi\b/i.test(d)) {
        return txs.push({ ...base, type: 'received', dir: 'in', party: party(d.replace(/\s+(?:to|into|in) (?:your )?Pochi(?: la Biashara)?.*$/i, '')), person: hasPhone(d), pochi: true });
      }
      if (/Funds received from|Business Payment from|Received from|Deposit of Funds|Promotion Payment|Reversal/i.test(d) && dir === 'in') return txs.push({ ...base, type: /Reversal/i.test(d) ? 'reversal' : 'received', dir: /Reversal/i.test(d) ? 'none' : 'in', party: /Business Payment from \d+ - (.+?)(?: via| Original|$)/i.test(d) ? d.match(/Business Payment from \d+ - (.+?)(?: via| Original|$)/i)[1] : party(d), person: hasPhone(d) || /Funds received from 2547/i.test(d) });
      if (/Pay Bill/i.test(d)) { const acc = d.match(/Acc\.?\s*(.+)$/i); return txs.push({ ...base, type: 'paybill', dir: 'out', party: party(d), account: acc ? acc[1] : null }); }
      if (/Merchant Payment|Buy Goods|Till/i.test(d)) return txs.push({ ...base, type: 'till', dir: 'out', party: party(d) });
      if (/Customer Transfer to|Send Money|Customer Send Money/i.test(d)) return txs.push({ ...base, type: 'sent', dir: 'out', party: party(d), person: true });
      if (dir === 'in') return txs.push({ ...base, type: 'received', dir: 'in', party: party(d) });
      skipped.push(d.slice(0, 120));
      txs.push({ ...base, type: 'other', dir: 'out', party: party(d) || 'Other' });
    });
    // a reversal row cancels the most recent payment of the same amount
    // A reversal cancels the transaction it names. Money back in cancels a payment out; money taken back cancels money in.
    // With no receipt named, fall back to the most recent opposite transaction of the same amount.
    txs.forEach((x, i) => {
      if (x.type !== 'reversal') return;
      const want = x.moneyDir === 'in' ? 'out' : 'in';
      const named = x.ref && txs.find((y) => y.receipt === x.ref && y.type !== 'fee' && y.type !== 'reversal' && y.type !== 'credit_draw');
      if (named) { named.reversed = true; return; }
      for (let j = i - 1; j >= 0 && j > i - 40; j--) { const y = txs[j]; if (y.dir === want && Math.abs(y.amt - x.amt) < 0.01 && !y.reversed) { y.reversed = true; break; } }
    });
    // A charge given back cancels the charge it names (or that shares its receipt), else the most recent charge of the same amount
    txs.forEach((x, i) => {
      if (x.type !== 'fee_refund') return;
      const ok = (f) => f.type === 'fee' && !f.refunded && Math.abs(f.amt - x.amt) < 0.01;
      let f = txs.find((y) => ok(y) && (y.receipt === x.ref || y.receipt === x.receipt));
      for (let j = i - 1; !f && j >= 0 && j > i - 40; j--) if (ok(txs[j])) f = txs[j];
      if (f) { f.refunded = true; feeByReceipt[f.receipt] = Math.max(0, (feeByReceipt[f.receipt] || 0) - x.amt); }
    });
    // attach charges to their parent transaction. A reversed payment is left out of the story, but its charge was
    // still paid, so the charge stays a loose fee unless a reversal naming the payment gave back that charge too.
    // (either its own row of the charge's amount, or one row of the payment and charge together)
    const chargeBack = (x) => { const c = feeByReceipt[x.receipt]; return txs.some((y) => y.type === 'reversal' && y.ref === x.receipt && y.moneyDir === 'in' && (Math.abs(y.amt - c) < 0.01 || Math.abs(y.amt - x.amt - c) < 0.01)); };
    txs.forEach((x) => {
      if (x.type === 'fee' || !feeByReceipt[x.receipt] || x._feeSet) return;
      if (x.reversed && !chargeBack(x)) { x._feeSet = true; feeByReceipt[x.receipt] = 0; return; }
      x.fee = feeByReceipt[x.receipt]; x._feeSet = true; if (x.reversed) x.feeRefunded = true; feeByReceipt[x.receipt] = 0; txs.forEach((f) => { if (f.type === 'fee' && f.receipt === x.receipt) f.attached = true; });
    });
    return { txs, skipped };
  };

  /* ---------- Generic mobile money SMS (MTN MoMo, Airtel Money and others) — beta ---------- */
  const CUR = '(UGX|GHS|GHC|RWF|ZMW|XAF|XOF|TZS|TSh|KES|Ksh|KSh|MWK|NGN|SLE|LRD|USD)';
  P.genericSms = function (msgs, providerName) {
    const txs = [], skipped = [];
    const amtRe = new RegExp('(?:' + CUR + '\\.?\\s?(-?[\\d,]+(?:\\.\\d+)?))|(?:(-?[\\d,]+(?:\\.\\d+)?)\\s?' + CUR + ')', 'i');
    msgs.forEach((m, i) => {
      const t = m.text.replace(/\s+/g, ' ').trim();
      const am = t.match(amtRe);
      if (!am) return; // no money in it: chats, promotions
      const curRaw = am[1] || am[4]; const amount = num(am[2] || am[3]);
      if (/failed|unsuccessful|declined|insufficient|not successful/i.test(t)) { skipped.push(t.slice(0, 140)); return; }
      let dir = null, type = 'other';
      const isLoan = /\b(loan|mokash|borrow|qwik ?loan|wewole|xtracash|airtel money loan|overdraft)\b/i.test(t);
      if (/(have received|received|credited|deposit(ed)? (of|to your)|cash in|disbursed)/i.test(t)) { dir = 'in'; type = 'received'; }
      if (/(have sent|\bsent\b|sent to|transferred to|transferred|payment of|paid to|payment to|you have paid|debited|withdrawn|withdraw|cash out|bought|purchase|repaid|repayment)/i.test(t) && !/received|credited/i.test(t.slice(0, 40))) {
        dir = 'out'; type = /withdraw|cash out/i.test(t) ? 'withdraw' : /payment|paid|bought|purchase/i.test(t) ? 'till' : 'sent';
      }
      if (isLoan && dir === 'in') { type = 'loan_in'; }
      if (isLoan && dir === 'out' && /repa/i.test(t)) { type = 'loan_repay'; }
      const ts = dateFromText(t) || m.ts;
      if (!dir) { skipped.push(t.slice(0, 140)); return; }
      if (!ts) { skipped.push('(no date) ' + t.slice(0, 130)); return; }
      const cur = curRaw.toUpperCase().replace('KSH', 'KES').replace('TSH', 'TZS').replace('GHC', 'GHS');
      const pm = t.match(dir === 'in' ? /from (?:agent )?([A-Z][A-Za-z .'&-]+?)(?=\s*[(,.]|\s+on\s|\s+\d|\s+Reason|$)/ : /(?:to|agent|from agent|from) ([A-Z][A-Za-z .'&-]+?)(?=\s*[(,.]|\s+on\s|\s+\d|\s+was|\s+Reason|$)/);
      const fee = t.match(new RegExp('(?:Fee|Cost|Charge|Interest)s?:?\\s*(?:' + CUR + ')?\\.?\\s?([\\d,]+(?:\\.\\d+)?)', 'i'));
      const bal = t.match(new RegExp('(?:new balance|balance is|balance:|Bal:?)\\s*(?:' + CUR + ')?\\.?\\s?(-?[\\d,]+(?:\\.\\d+)?)', 'i'));
      const id = t.match(/(?:Transaction Id|TID|Txn ID|ID):?\s*([A-Z0-9.]+)/i) || t.match(/^([A-Z0-9]{8,12})\s/);
      const rawParty = pm ? pm[1] : '';
      const loanT = type === 'loan_in' || type === 'loan_repay';
      txs.push({ id: id ? id[1] : 'g' + i, ts, amt: Math.abs(amount), dir: loanT ? 'none' : dir, type, party: loanT ? 'Mobile loan' : (stripPhone(rawParty) || (type === 'withdraw' ? 'Cash withdrawal' : 'Unknown')), person: !loanT && (hasPhone(t) || type === 'sent'), account: null, fee: fee ? num(fee[fee.length - 1]) : 0, bal: bal ? num(bal[bal.length - 1]) : null, cur, src: 'sms', provider: providerName, cleared: true });
    });
    return { txs, skipped };
  };

  /* ---------- Entry point ---------- */
  /* Names arrive in capitals. An apostrophe is part of the name (Nyong'o, Ng'ang'a), except after a lone O (O'Brien) */
  const INITIALS = /^(kplc|kcb|ncba|dtb|kra|nssf|sha|nhif|helb|mtn|atm|pdq|dstv|gotv|jkia|sgr|usd|kes|tv|uk|cic|icea|ntsa|m-pesa)$/i;
  P.titleCase = function (s) {
    return String(s || '').toLowerCase().replace(/[^\s,&/()]+/g, (w) => INITIALS.test(w) ? w.toUpperCase() : w.replace(/(^|[-.])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/^O(['’])(\p{L})/u, (m, a, b) => 'O' + a + b.toUpperCase()));
  };
  /* The same confirmation pasted twice is one payment. Only an M-PESA code can prove it, so messages without one are all kept. */
  P.dropRepeats = function (msgs) {
    const seen = new Set(); let repeats = 0;
    const kept = msgs.filter((m) => { const t = m.text.replace(/\s+/g, ' ').trim(); if (!/^[A-Z0-9]{10}\s*confirmed/i.test(t)) return true; if (seen.has(t)) { repeats++; return false; } seen.add(t); return true; });
    return { msgs: kept, repeats };
  };
  P.fromMessages = function (raw, name) {
    const { msgs, repeats } = P.dropRepeats(P.splitMessages(raw, name));
    if (!msgs.length) return { txs: [], skipped: [], provider: null, messages: 0 };
    // CSV statement pasted or uploaded
    if (/Receipt No/i.test(raw.slice(0, 400)) && /,/.test(raw.slice(0, 400))) { const r = P.mpesaStatementCsv(raw); return { ...r, provider: 'M-PESA', messages: r.txs.length, kind: 'statement' }; }
    const prov = P.detect(msgs);
    const r = prov === 'mpesa' ? P.mpesaSms(msgs) : P.genericSms(msgs, prov === 'mtn' ? 'MTN MoMo' : 'Airtel Money');
    return { ...r, provider: prov === 'mpesa' ? 'M-PESA' : prov === 'mtn' ? 'MTN MoMo' : 'Airtel Money', messages: msgs.length, repeats: repeats + (r.repeats || 0), kind: 'sms' };
  };

  let pdfLib = null;
  P.preloadPdf = function () {
    if (!pdfLib) pdfLib = import(window.PD_PDFJS_LIB || new URL('vendor/pdf.min.js', document.baseURI).href).then((lib) => { lib.GlobalWorkerOptions.workerSrc = window.PD_PDFJS_WORKER || new URL('vendor/pdf.worker.min.js', document.baseURI).href; try { lib.__pdWorker = new lib.PDFWorker(); } catch (e) { /* falls back to a worker per document */ } return lib; }).catch((e) => { pdfLib = null; const err = new Error('PDF reader failed to load'); err.pdLoad = true; err.cause = e; throw err; });
    return pdfLib;
  };
  P.pdfText = async function (arrayBuffer, password) {
    const lib = await P.preloadPdf();
    const doc = await lib.getDocument({ data: arrayBuffer, password: password || undefined, isEvalSupported: false, worker: lib.__pdWorker || undefined }).promise;
    let text = '';
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const c = await page.getTextContent();
      text += ' ' + c.items.map((i) => i.str).join(' ');
    }
    return { text, pages: doc.numPages };
  };
  /* files: [{ data: () => Promise<ArrayBuffer>, password }]. An error carries the index of the file it came from. */
  P.fromPdfs = async function (files, onStep) {
    const got = [];
    for (let i = 0; i < files.length; i++) {
      if (onStep) onStep(i);
      try { const t = await P.pdfText(await files[i].data(), files[i].password); got.push({ ...t, rows: P.statementRows(t.text) }); } catch (e) { if (e && typeof e === 'object') e.pdFile = i; throw e; }
      if (!got[i].rows.length) { const e = new Error('No M-PESA transactions'); e.pdEmpty = true; e.pdFile = i; throw e; }
    }
    const nums = got.map((g) => P.statementNumber(g.text)), first = nums.find(Boolean), odd = nums.findIndex((n) => n && n !== first);
    if (odd > -1) { const e = new Error('Different numbers'); e.pdNumbers = true; e.pdFile = odd; throw e; }
    const m = P.mergeStatementRows(got.map((g) => g.rows)), r = P.mpesaStatementRows(m.rows);
    return { ...r, provider: 'M-PESA', messages: r.txs.length, kind: 'statement', files: got.length, pages: got.reduce((n, g) => n + g.pages, 0), repeats: m.repeats, gaps: P.statementGaps(got.map((g) => P.statementSpan(g.text, g.rows))) };
  };
  P.fromPdf = (arrayBuffer, password) => P.fromPdfs([{ data: async () => arrayBuffer, password }]);

  window.PDParse = P;
})();
