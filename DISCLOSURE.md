# Privacy, permissions and risks

Plain words, no small print. If any of this is wrong or unclear, open an issue.

## The web app

- Your file is opened by JavaScript **inside your browser**. There is no server that receives it.
- The page loads only its own files (HTML, CSS, scripts, fonts, a PDF reader). A Content Security Policy blocks connections to any other site except the two visit counters below. You can check: open the page and pick how you'll load your data, switch off Wi-Fi and mobile data, then load your file. It still works. (Screenshots are the exception: the text reader downloads the first time you use that route.)
- **What is counted, and what never leaves.** To learn what helps, the page counts visits and steps anonymously:
  - [GoatCounter](https://www.goatcounter.com) receives the page address, screen width, the site you came from (not the full link), and short fixed step labels such as "Story mode opened" or "Read failed: wrong password", plus your answer if you fill in the "what's it worth to you" question. The code that sends them is [`app/js/mk.js`](app/js/mk.js): every label is cut to 40 characters and stripped of anything but plain text.
  - Cloudflare Web Analytics, from the host, counts page loads and load speed. It sets no cookies.
  - **Never sent:** your file, its contents, amounts from it, names, phone numbers, messages, file names or anything you type. No cookies, no account, no advertising.
- **Nothing is saved** unless you tick "Remember my sorting and targets". Then only your category choices and budget targets are stored in your browser, with each person kept as a scrambled code (a hash mixed with a random value unique to your browser), never as a name. Transactions are never stored. "Clear my data" removes everything.
- Hosting: if you use a hosted copy (GitHub Pages or another host), that host sees that you visited the page, like any website. It does not see your file.

## Each route

### M-PESA statement PDF (recommended)
- You request it yourself (M-PESA app → Statements, or `*334#` → My Account → M-PESA Statement). It arrives by email; the password arrives by SMS and differs for each statement.
- You give the app only that one file.
- Limits: statements show less than SMS about M-Shwari fees and rollovers, and nothing about Fuliza daily charges.

### Messages from a Mac (iPhone users)
- Works only if your iPhone forwards SMS to your Mac (Settings → Messages → Text Message Forwarding). **Android phones don't sync texts to a Mac.**
- The script needs **Full Disk Access** for the app that runs it (usually Terminal). **This is a broad macOS permission: that app can read every file on your Mac, not only Messages.** Turn it on, run the script, turn it off again.
- The script copies the Messages database to a temporary folder, reads only messages from mobile-money senders, drops texts that look like codes or PINs, writes a JSON file, then deletes the copy. It never changes your messages and contains no network code.
- If you ask an AI desktop app (Claude, ChatGPT…) to read your Messages for you, the same permission applies to that app, and the messages it reads are sent to that AI company.

### Android SMS backup
- An SMS backup app (for example *SMS Backup & Restore* by SyncTech) needs permission to read **all** your texts, including bank and one-time codes.
- Back up to your phone's storage only. Load the file, then delete it. Don't send it to cloud storage, email or chat apps.

### Windows
- Windows can't read your phone's texts directly. Use the statement PDF, or an Android backup file.

### iPhone without a Mac
- iPhones don't let apps export SMS. Use the statement PDF.

### MTN MoMo and Airtel Money (beta)
- Message formats vary between countries and change over time. The parser uses general patterns; some messages won't be read and are listed after loading.
- Some MTN and Airtel markets offer statements in their apps. PDF statements from them are not yet supported.

## AI assistants

- Whatever you paste or upload into an AI assistant goes to that company. Check its data settings: on some plans, chats can be used to improve models unless you switch that off.
- The app's **Ask your AI** summary contains totals, categories, dates and patterns. It is built to leave out people's names, phone numbers and message text: payees that look like people are counted, not named, and shop names must match a known business pattern word for word. Read the summary before you paste it; no automatic filter is perfect. Business names are included unless you untick that option.
- A full statement or raw SMS **does** contain names and phone numbers. Share those only if you accept that.

## Accuracy

- Figures come from what your statement or SMS say. Fuliza daily charges are **estimated** from changes in the outstanding amount; treat them as a floor.
- The "20% cashback missed" assumes M-Shwari's early-repayment offer applied to that loan. Check your own messages.
- Categories come from matching business names and are approximate.
- "Possible double payment" means the same amount to the same place within 30 minutes. It is often deliberate.
- This is not financial advice.

## Not affiliated

Pesadithi Lab is independent and open source. It isn't made by, endorsed by or affiliated with Safaricom, M-PESA, NCBA, KCB, MTN, Airtel, Apple, Google, OpenAI or Anthropic. Product names belong to their owners.

_Menus, app steps and plan limits described in this file were checked in November 2026. Providers change them; their official apps and pages are the final word._
