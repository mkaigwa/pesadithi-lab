# Change log

The public version is on the site under "What's new". Keep the two in step. Each entry: date, AI model, what changed.

## 27 December 2026, built with Claude Opus 5.5
- SMS reversals: both directions are read ("is credited to" and "debited from"), the reversal keeps its own code and cancels the transaction whose code it names, and "New M-PESA account balance is" is read. A reversed payment's charge now stays a charge in `app/js/analyse.js` (it was dropped with the payment), so statement and SMS agree. From 15 real reversals, 2021 to 2026: the charge is not given back. `app/js/parse.js`, `app/js/analyse.js`, with tests.
- Statement charge rule needs "Charge" as a word of its own and skips "Funds received from", "Business Payment from" and "Received from" rows: money from "SUPERCHARGE LTD" was read as a charge given back. With a test.
- Pochi: five real advert endings added to the tests; "New Pochi balance" counts only as "New Pochi balance is". The story says once that Pochi support is in beta, with a link to mark.co.ke/contact.
- Cloudflare Web Analytics dropped: its hosts are out of the Content Security Policy, so the beacon Cloudflare injects is blocked even before it is switched off in the dashboard. Page, `DISCLOSURE.md`, `app/llms.txt` and `tools/artifact/build_hosted.py` updated. `DISCLOSURE.md` now lists every step and event counted.
- `app/_headers` for Cloudflare Pages: nosniff, Referrer-Policy, X-Frame-Options DENY, `frame-ancestors 'none'`, Permissions-Policy, HSTS (one year, this host only).
- Count-ups clamp at zero, so a slow first frame no longer shows a negative figure.
- Later the same day: Cloudflare Web Analytics is back on, beside GoatCounter. Its hosts are back in the Content Security Policy, and the page, `DISCLOSURE.md`, `app/llms.txt` and `tools/artifact/build_hosted.py` name both counters again.
- PostHog (EU) added as a third counter, for funnels, retention, heatmaps and a front-page recording. `app/js/ph.js` holds the key and a fixed list of events and labels; anything else is dropped. Click positions are sent for heatmaps. The recording covers the front page and the route chooser only, with every field masked and the parts that can show money data blocked (`ph-no-capture`), and stops for the visit at the first route chosen, file picked, text typed or pasted, demo or sample opened, move to any other part of the site, or story drawn. Page addresses and referrers lose anything after ? everywhere, the recording included. No feature flags or remote settings are fetched: PostHog's settings are written in `ph.js`. Off for Do Not Track, Global Privacy Control and any host but pesa.mark.co.ke. Library vendored from npm (posthog-js 1.467.13, Apache-2.0). Content Security Policy adds only eu.i.posthog.com. New steps for both counters: Route chosen, Story finished, AI prompt copied, Remember ticked. "Clear my data" also resets PostHog. Page, `DISCLOSURE.md`, `README.md`, `app/llms.txt` and `tools/artifact/build_hosted.py` updated. Tests: `tests/ph.test.js`, and `tests/ph-smoke.js` in a browser.

## 26 December 2026, built with Claude Opus 5.6
- Fix: Safaricom's Pochi la Biashara advert at the end of ordinary receipts no longer marks the payment as Pochi income (SMS only; statements were not affected). `app/js/parse.js`, with a test.
- "Which period?" shows money in, money out and charges for each choice. Digits roll up or down with the figure.
- A tick draws once data has been read.
- Pattern cards in the story open into a full view: evidence, a tip and the chart. Phones without `<dialog>` go straight to the chart.
- Home page polish: the bottom bar no longer stays on after jumping to the top, contrast fixes, sentence-case labels, larger tap areas, press feedback.
- Nothing saved on a phone changes: same storage keys, same formats.

## 25 December 2026, built with Claude Opus 5.6
- Category names people use here: Groceries is now Shopping, Education is School fees, Going out is Sherehe (Shopping became Other shopping). Saved budgets are carried over through `RENAMED` in `app/js/merchants.js`.
- The home-page phone reads a statement line by line, with SMS as a second option. It starts when it comes on screen; before, it ran at page load and had finished before anyone scrolled to it.
- Swipe Amani's people left or right on the home page.
- A person whose payments are all labelled counts as sorted, and each label gets its own budget line. Before, they stayed under "not sorted yet".
- Undo covers payment labels too, stays available at the end, and a "Sorted so far" row brings back anyone. Payment labels can be removed.
- "Start sorting" now lands on the first card on phones.
- Search and AI assistants: robots.txt, sitemap, llms.txt, structured data that mirrors the questions on the page, a clearer title, and a real 404 page.
- Clearer words: who Amani is, what Fuliza costs, how to use your own AI, and the 6 patterns.

## 24 December 2026 (second release), built with Claude Opus 5.6
- The 3D year measures the space its words leave and fits itself there, so the two no longer collide on squarer laptop windows, tablets or phones held sideways. A key explains the colours.
- Loading page: the statement comes first, with a "Choose the PDF" short cut above the instructions; less used routes fold away.
- A home page led by pictures: charges, Fuliza days, budget, people, Wrapped and AI questions, each drawn from the demo year and opening its tool. The guessing game and repeated sections are gone; the menu says "Add my statement" and "Use your own AI".
- New link preview picture and title. "Attach SMS" in the menu is now "Load yours".

## 24 December 2026, built with Claude Opus 5.6
- Several M-PESA statements at once (up to 24), each with its own code. Overlapping months count once, gaps are named, and two phone numbers can't be mixed. Before this, choosing several PDFs read only the first without saying so.
- Money in shows how much arrived from bank accounts, and asks whether it was pay or your own money moving across.
- Wrapped: what borrowing cost per KES 100, and one thing to try.
- Tighter titles and captions: charges, Fuliza and the cost of borrowing come first.
- A "Coming next" list, led by the money habits score.
- The Swahili lines in Wrapped are switched off (`SWAHILI` in `app/js/app.js`) until they have been read through.

## 24 December 2026, built with Claude (designed 22 December)
- A year in 3D on the home page, a guessing game, and a new Wrapped with pictures, video and sound.
- One person, several jobs; editable categories; a labels file; the last six months against the six before.

## 8 to 13 December 2026, built with Claude
- Reads the 2026 statement layout as well as the older one.
- Statement charges no longer counted twice; part-paid M-Shwari loans show their real cost.
- Chama counts as savings; Pochi la Biashara counts as side-hustle income.
