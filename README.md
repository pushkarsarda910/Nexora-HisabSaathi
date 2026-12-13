# HisabSaathi — Bolke hisab rakho

A mobile-first bookkeeping app for small Indian shop owners. Speak or type in **English, हिंदी or मराठी** and record four separate things: **sales, payments received, customer udhaar (credit given) and expenses**. Nothing is written to the books until you check and tap **Save entries**.

> Sales are never counted as cash received. Payments received, credit given and expenses stay separate.

## Run from a clean clone

```bash
docker compose up --build
```

Open **http://localhost:3000**. No `.env`, API key or secret is required. The optional Assistant voice also needs no key, but when it is on it sends short reply text to an online voice service; it can be switched off in Settings.

- Data lives in the named Docker volume `hisab-data` and survives restarts.
- Stop with `docker compose down`. Delete data with `docker compose down -v`.

Local development with Node.js 20+:

```bash
npm install
npm start
# open http://localhost:3000
```

`npm run dev` restarts on file changes. `npm test` runs the parser, database, name-normalisation, Ask, friendly-error, spoken-command and voice tests (65 tests at the time of this pass).

## What the app does

- **First launch:** choose English / हिंदी / मराठी. Change it later in Settings.
- **Home:** a large **Tap and speak** mic, an **or type** link, and today's sales, udhaar to collect and expenses.
- **Add/Speak:** browser speech recognition (`en-IN`, `hi-IN`, `mr-IN`) uses the language chosen at first launch or in Settings. There is no mid-speech language switching. A large text box also accepts typing or an external dictation tool such as Wispr Flow; its help panel explains what to do if you don't have that tool. Text is only parsed when you press **Send**. The screen is labelled **Speech engine: browser**. No Wispr API code or key is used.
- **Confirmation card:** lists every understood row with type, amount, customer, category and date. Uncertain amounts are highlighted with **Did you mean?** chips. Voice-derived amounts are marked **Please check** because speech engines can turn `6000` into `1000`. Use **Edit what I heard** to correct the transcript. **Cancel** saves nothing. If one sentence contains two possible amounts, the card asks one short question and disables Save until you pick or type one.
- **Spoken review commands:** on the confirmation card, tap **Speak a command** and say save, edit or cancel (English, Hindi or Hinglish). The same buttons remain available. *(not browser-tested)*
- **Assistant voice (on by default):** Settings has an **Assistant voice** toggle, remembered on that device. When it is on, the server sends the short spoken reply text to Microsoft's Edge read-aloud text-to-speech service to produce a natural voice. That text can include customer names and amounts; the service is **not an official public API** and can fail. The app does not store the text. If the service fails, is slow or is blocked, the reply is spoken by the browser's `speechSynthesis`; if no voice is available, the reply stays silent and only the text is shown. Turn the toggle off in Settings to keep all replies silent.
- **Ask:** deterministic answers from saved records, with the transactions used listed underneath (date, type, customer, amount). It understands today, yesterday, parso, this week, last week, this month, last month, this year, `5 December`, `December 5`, `12/11/2026` and `5 tareekh`. If no records were used, it says so. A mic button lets you ask by voice. Labelled **Built-in answers** — no AI.
- **Customers:** balances, ledger and a quick payment-received form.
- **Reports:** Today / This week / This month, a **What stands out** insights block (best sales day, average sales per day, biggest expense category, new udhaar), a sales-and-expense trend, an expense donut chart with percentages, and udhaar to collect. Every transaction has **Edit** and **Delete**; Delete asks for confirmation. A 10-second **Undo** appears after saving.
- **Close My Day:** on Home, saves a snapshot of the day's sales, payments, expenses, udhaar, cash movement and entry count. Closing again refreshes the snapshot; entries stay editable and no data is locked.
- **Downloads:** Sales, Udhaar or Everything as a real Excel `.xlsx` workbook (column widths, formatted dates, separate sheets) or as CSV.
- **Demo data (optional):** Settings → **Load demo data** adds about 15 clearly labelled sample kirana transactions over two weeks with Ramesh, Suresh and Meena, plus electricity/rent/supplies/salary expenses. Every demo row has a **Demo** badge, a **Demo data is on** banner is shown, and **Remove demo data** deletes only demo rows.

### Example to try

```
Aaj total bikri 6000 hui, 5 bills. Ramesh ko 2000 udhaar,
ek purane customer se 1000 mile, bijli 1500.
```

The card shows four separate entries: Sales ₹6,000 (5 bills), Credit ₹2,000 to Ramesh, Payment received ₹1,000, Expense ₹1,500 (electricity). The unnamed payment gets a non-blocking question.

## Demo mode and optional AI

Out of the box the app runs in **Demo mode: built-in parser** and says so in the UI. The rule parser handles English, Hinglish, Hindi and Marathi, including `dedh hazaar`, `paanch sau`, `dhai hajar`, `ek lakh`, `6k`, `aaj`, `kal` and `parso`.

If you set a key, the app can optionally clean the transcript before parsing and/or extract entries with an OpenAI-compatible model. It is labelled **AI transcript cleanup · model** or **AI extraction · model**; on failure it falls back to the built-in parser and labels the result **AI unavailable — built-in parser**. It never claims AI is live when no key is set.

| Variable | Purpose | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` / `LLM_API_KEY` | Enables optional AI features | empty → built-in parser |
| `OPENAI_BASE_URL` | Compatible API endpoint | provider default |
| `LLM_MODEL` | Model name | `gpt-4o-mini` |
| `PORT` | Listening port | `3000` |
| `DB_PATH` | SQLite file path | `/app/data/hisab.db` in Docker |
| `COOKIE_SECURE` | Set `1` behind HTTPS | `0` |

`.env.example` contains commented placeholders only. Compose reads `.env` automatically if you create one, but the app does not need it.

## How it is built

- **Server:** Node + Express, CommonJS; `better-sqlite3` stores amounts as integer paise.
- **Auth:** `scrypt` password hashes, random session tokens stored as SHA-256 hashes, HttpOnly `SameSite=Lax` cookie. Every customer and entry row has `user_id`, so accounts are isolated.
- **Parser:** `server/parser.js` is a self-contained rule engine. `server/llm.js` is an optional layer that normalises model output into the same draft shape.
- **Frontend:** plain HTML, CSS and ES modules, no build step. UI strings live in `public/js/i18n.js` in three languages.
- **Safety:** security headers, same-origin state changes, parse throttle, client and server validation before save.

## Known limitations

- Speech recognition comes from the browser's Web Speech API. Availability, accents, noise and accuracy are outside the app's control; real-microphone accuracy was not verified in QA. The recogniser language is fixed from the chosen UI language. Spoken review commands are unit-tested, but the live speech path was not exercised with a real microphone.
- Offline speech is not supported by Web Speech; an internet connection is normally required.
- The Assistant voice sends the short reply text (which can include customer names and amounts) from the server to Microsoft's Edge read-aloud service. That service is not an official public API, may be slow or unavailable, and receives the text; the app does not store it. Turn the voice off in Settings to keep replies silent, and the browser voice is the fallback.
- Ask answers are deterministic rules, not a chatbot, and do not show charts.
- No inventory/stock/GST invoicing, no HTTPS termination in the container and no backup system.
- Single container: the in-memory login throttle resets on restart.
- The 360 × 800 layout was checked in headless Chrome with no horizontal overflow on Home, Reports, Ask and the entry sheet; it was not checked on a physical phone.
- Docker was unavailable in this polish pass, so the regression ran with `node server/index.js` on port 3000. The Docker files are unchanged from the previously verified submission.
- CSV opens in Excel; XLSX is generated without formulas.

## Project layout

```
server/index.js      Express routes, export and demo endpoints
server/db.js         SQLite schema, queries and per-user isolation
server/auth.js       hashing and sessions
server/parser.js     English/Hindi/Marathi rule parser
server/names.js      cross-script customer name identity
server/llm.js        optional AI extraction and transcript cleanup
server/ask.js        built-in answers and supporting transactions
server/tts.js        natural voice service, cache and limits
server/i18n.js       localized answer strings
public/index.html    single-page shell
public/js/app.js     screens and interaction
public/js/voice.js   Web Speech wrapper with silence detection
public/js/commands.mjs  spoken save/edit/cancel matching
public/js/errors.mjs    friendly server-error message mapping
public/js/api.js     API client
public/js/i18n.js    UI strings for en/hi/mr
public/css/styles.css
tests/               parser, database, names, Ask, error, command and voice tests
Dockerfile
docker-compose.yml
.env.example
README.md
TECH_SUMMARY.md
```
