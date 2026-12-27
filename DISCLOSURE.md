# Privacy, permissions and risks

Plain words, no small print. If any of this is wrong or unclear, open an issue.

## The web app

- Your file is opened by JavaScript **inside your browser**. There is no server that receives it.
- Apart from three visit counters (GoatCounter, Cloudflare Web Analytics and PostHog, below), the page loads only its own files: HTML, CSS, scripts, fonts, a chart library, a PDF reader and, for screenshots, a text reader. A Content Security Policy blocks connections to any other site. You can check: open the page and pick how you'll load your data (that loads its reader while you're online), switch off Wi-Fi and mobile data, then load your file. It still works. (Screenshots are the exception: the text reader downloads the first time you use that route.)
- **What is counted, and what never leaves.** To learn what helps, the page sends short, fixed labels to [GoatCounter](https://www.goatcounter.com). The code that sends them is [`app/js/mk.js`](app/js/mk.js), called through [`app/js/track.js`](app/js/track.js): every label is cut to 40 characters and stripped of anything but plain text. This is everything it can send:
  - **A visit:** the page address and title, your screen width, and the site you came from (its address without anything after a ?), or a campaign label from a `?ref=` or `utm_source=` link.
  - **How you loaded data:** the route you picked (statement PDF, screenshots, pasted SMS, Mac Messages, Android backup, MTN or Airtel), counted once when you pick it and again when your data is read (or from the home-page paste box), with whether it was read as a statement or as SMS, or that you tried the sample message.
  - **A read that failed,** by a fixed reason such as "wrong password", "password needed", "file type", "two numbers" or "sms none matched", and for an unexpected error, its type name (for example `InvalidPDFException`), never its message.
  - **Tools and the demo:** which tool you opened (price, Fuliza, budget, sort, Wrapped or AI), that the demo story opened, and which home-page demo you played (sound, the year views, sorting, or reading a statement or SMS).
  - **Story steps:** reaching the last chapter of the story, Story mode opened, a person's payments split by purpose, slides saved (how many), a video made. Each says whether it was the demo. Also that you copied the Ask your AI prompt, and that you ticked "Remember".
  - **The "what's it worth to you" question,** if you answer it: the amount you picked, how often, and which parts you found useful.
  - **Actions:** that you copied something, that you shared (a file or a link), that you downloaded a file (its type, such as png or csv), and links you followed to other sites (the site's address, such as x.com, and the part of the page the link was in).
  - **With every request:** like any request to another site, it also carries your IP address and the type of browser you use, plus a random code so the request isn't cached. Your browser also sends the page's address without its path (https://pesa.mark.co.ke/). [GoatCounter's own privacy policy](https://www.goatcounter.com/help/privacy) says what it keeps.
- **Cloudflare Web Analytics**, from the host. Cloudflare, which serves the page, adds its own small script to it. That script counts page views and how fast the page loads and draws. It receives the page's address, the page you came from and the page's timing figures, and, like any request to another site, your IP address and the type of browser you use. It sets no cookies and sees none of the steps above. [Cloudflare's privacy policy](https://www.cloudflare.com/privacypolicy/) says what it keeps.
- **PostHog**, so Mark can see which steps people reach and whether they come back. It runs only on pesa.mark.co.ke, and not at all if your browser has Do Not Track or Global Privacy Control on. The code is [`app/js/ph.js`](app/js/ph.js); the PostHog library it loads comes with the page ([`app/vendor/posthog-1.467.13.js`](app/vendor/posthog-1.467.13.js)), and everything goes to PostHog's EU servers (eu.i.posthog.com). This is everything it receives:
  - **The same steps as GoatCounter,** listed above, checked against a fixed list in `ph.js`: a step or a label that isn't on the list is dropped before anything is sent.
  - **Page views and page leaves:** the page address (without anything after a ?) and title, the site you came from (its address without anything after a ?, so no search words), campaign labels from `utm_` links, your screen and window size, your browser's language and time zone, and the browser, operating system and type of device, as PostHog's library reads them.
  - **Where you tap or click, for heatmaps:** the position on the page and whether it was in a bar fixed to the screen. Not what you tapped, and no text.
  - **The page address is tidied first.** While PostHog is on, anything after a ? in the address is taken out of the address bar as the page opens, before anything is recorded; `utm_` campaign labels are kept and sent once, with the first page view.
  - **A recording of the front page, until you start.** From the moment the page opens, PostHog records what is on screen, your clicks and taps and how you scroll, on the front page and the page where you choose how to load your data. Anything you type into a box shows as asterisks, and the parts of the page that can hold your money data, file names or results are left out of the recording entirely. The recording stops for good, for the rest of that visit, the moment you choose how to load your data, pick a file, type or paste into any box, open the demo story or the sample, go to any other part of the site, or a story is drawn. It never sees your file, your story or your figures.
  - **A random ID kept in this browser's storage** (localStorage, not a cookie), so returning visits can be counted. It is never linked to your money, to anything you type, or to your name: Pesadithi has no accounts, and never tells PostHog who you are.
  - **With every request:** like any request to another site, your IP address and the type of browser you use.
  - No cookies. Recordings and events are kept by PostHog in the EU. [PostHog's privacy policy](https://posthog.com/privacy) says what it keeps.
- **Never sent to any counter:** your file, its contents, amounts from it, names, phone numbers, messages, what you copied or shared, file names or anything you type. No cookies, no account, no advertising.
- **None of your money data is saved** unless you tick "Remember my sorting and targets". Then only your category choices and budget targets are stored in your browser, with each person kept as a scrambled code (a hash mixed with a random value unique to your browser), never as a name. Transactions are never stored. Without "Remember", closing the tab clears your money data.
- **Kept either way, in your browser only:** your display settings (light or dark, currency shown, full-screen story, Story mode wallpaper and hidden amounts), PostHog's random ID (a random number on this device so Mark can see if people come back; it is never linked to your money or anything you type) and, if you answer it, your "what's it worth" answer, so you aren't asked twice. If you read screenshots, the text reader's language file is kept too, so it doesn't download again; it holds nothing of yours. "Clear my data" removes everything except that language file, PostHog's random ID included, and stops PostHog storing a new one for the rest of that visit.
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
