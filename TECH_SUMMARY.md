# HisabSaathi — Verified Technical Summary

Only facts verified during the 2026-11-30 QA and cleanup pass are recorded here.

## 1. Languages and frameworks

- Runtime: Node.js 22 in Docker (`node:22-bookworm-slim`).
- Server: Express 4, CommonJS. Database: `better-sqlite3` 12. Excel export: `exceljs`.
- Frontend: plain HTML, CSS and ES modules; no frontend build step.
- Auth: `crypto.scryptSync` password hashing; random session tokens stored as SHA-256 hashes in SQLite; HttpOnly `SameSite=Lax` cookie.

Authored source lines, excluding `node_modules` and `package-lock.json`:

| Type | Files | Lines |
| --- | ---: | ---: |
| JavaScript (`server/`, `public/js/`, `tests/`) | 16 | 6,965 |
| HTML | 1 | 426 |
| CSS | 1 | 833 |
| Markdown (README + two audit docs) | 3 | 234 |
| Dockerfile + docker-compose.yml | 2 | 46 |
| JSON / manifest / SVG / dotfiles | 6 | 91 |
| **Total** | **29** | **8,595** |

That is well over the required ~300 lines of original code.

## 2. Speech engines and supported languages

- **Default: browser Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) with locales `en-IN`, `hi-IN`, `mr-IN`. The recogniser language is fixed from the language chosen at first launch or in Settings; there is deliberately no mid-speech switching. The UI says **Speech engine: browser**.
- **External dictation tools such as Wispr Flow:** they type into the large text box on the Add/Speak screen. The app reads that box only on **Send**. No Wispr API, SDK, key or network call exists in the repository. The help panel explains what to do without Wispr Flow: use the browser mic or type.
- **Optional AI transcript cleanup:** if `OPENAI_API_KEY` or `LLM_API_KEY` is set, voice-derived transcripts may be sent to an OpenAI-compatible chat endpoint for cleanup before parsing. It is labelled **AI transcript cleanup · {model}** and falls back to the original transcript on failure.
- Text parsing really supports **English, Hinglish, Hindi (Devanagari) and Marathi (Devanagari)**. Real microphone recognition accuracy, accents, noise and offline behaviour were **NOT TESTED** in this environment; the in-app browser had microphone permission denied.

## 3. How text becomes records

- The default path is a **rule-based parser** (`server/parser.js`), not an AI model. It has dictionaries for Indian number words and scales (`dedh hazaar`, `paanch sau`, `dhai hajar`, `ek lakh`, `6k`), transaction keywords in three languages, clause splitting, date hints, customer-similarity questions and amount uncertainty.
- It separates sale, payment received, credit given and expense. A sale is never counted as cash received.
- If an API key is configured, `server/llm.js` can optionally clean the transcript and/or extract structured entries; its output is normalised into the same draft shape. On failure it falls back to rules and labels the result **AI unavailable — built-in parser**.
- Without a key: `/api/config` returns `engine.mode=demo`, `configured=false`, `labelKey=engineDemo`, and the UI says **Demo mode: built-in parser**. No feature claims live AI.

## 4. Database and per-user isolation

- SQLite file: `/app/data/hisab.db` in Docker (named volume `hisab-data`), or `data/hisab.db` locally via `DB_PATH`.
- Tables: `users`, `sessions`, `customers`, `entries`. `entries.is_demo` marks optional demo rows.
- Amounts are stored as integer paise; the API exposes rupees.
- Every customer and entry row has `user_id`; all reads and writes filter by the authenticated `user.id`. Verified with two accounts: A saw only their ₹5,000 udhaar/Ramesh, B saw only their ₹7,000/Suresh.
- Customer identity is normalised across scripts: `Ramesh`, `रमेश` and `रमेशला` resolve to one customer; a startup migration merges older duplicates.
- Passwords verified in the database: prefix `scrypt$`, length 178, plaintext absent.

## 5. How totals are calculated

- Totals come from SQL `SUM`/`COUNT` in `server/db.js` (`sumKind`, `sumKindOn`, `customerBalances`, `customerLedger`, `report`) — never from an AI model.
- `cashIn = payments received − expenses`; sales are excluded from cash movement.
- Verified after saving, editing, deleting and undoing entries: Home and Reports numbers recalculated immediately.

## 6. Export formats

- `/api/export/:kind?range=...&format=...`, where kind is `sales`, `udhaar` or `all`.
- **XLSX (default):** real Excel workbook from `exceljs`, with column widths, `dd mmm yyyy` date formatting, frozen header row, auto-filters and separate sheets (Sales, Udhaar, Customer ledger).
- **CSV:** UTF-8 with BOM; dates written as `30 Nov 2026` so Excel does not collapse them into `####`.
- Verified HTTP 200, valid XLSX `PK` signature, correct `Content-Disposition`, and CSV date rows.

## 7. External services and failure behaviour

| Service | Used for | Missing / slow / down |
| --- | --- | --- |
| Docker Hub | `node:22-bookworm-slim` base image | Build fails without network or cached image. Not tested offline. |
| npm registry | `npm ci` during image build | Build fails without network or cache. Not tested offline. |
| Browser speech service (usually Google for Chrome) | Web Speech recognition | App reports the browser error, explains it in the chosen language, and focuses the text box. Verified for denied permission. Accuracy offline NOT TESTED. |
| OpenAI-compatible API (optional key) | Transcript cleanup / AI extraction | No key → built-in parser with Demo mode label. Key but failure → fallback with honest label. Live-key behaviour NOT TESTED. |
| Wispr Flow (optional external tool) | Dictation into the text box | No integration code; if absent, use browser mic or typing. |

## 8. Feature status

**Fully working (verified by running):**
signup/login/logout, wrong-password rejection, scrypt hashes, two-user isolation, three-language UI, rule parsing of English/Hinglish/Hindi/Marathi and spoken number words, one-breath multi-transaction splitting, confirmation with no save before Save, Edit/Cancel, save/edit/delete/undo, customer balances and ledger, Home numbers, Ask answers with supporting transactions, daily/weekly/monthly reports, donut chart, export to XLSX/CSV, optional demo dataset with badges/banner/removal, Send-only dictation text box, error handling, persistence across container restart.

**Partly working:**
- Voice: browser engine works only where mic permission is granted; real accuracy NOT TESTED.
- Reports: totals, trend and charts work; no `Close My Day`.
- Ask: understands relative periods (`today`, `yesterday`, `this week`, `this month`) but not arbitrary explicit dates. Verified: `Give me everything about 29 October` resolves to today, not 29 October.

**Not built:**
`Close My Day`, explicit-date Ask queries, inventory/stock/GST invoicing, HTTPS termination in the container, backup system, real XLSX formulas.

## 9. Known limitations

- Browser Web Speech accuracy is outside the app's control; noise, accents and offline use were NOT TESTED.
- The recogniser language is fixed from the UI language; Hinglish spoken while the app is in English is not auto-switched.
- Ask is deterministic code, not a chatbot, and does not parse explicit calendar dates like `29 October`.
- Mobile 360 px layout was NOT visually verified (no viewport emulation available in QA).
- Single container; in-memory login throttle resets on restart.
- No HTTPS by default and no backups.
- CSV/XLSX are data exports, not reconciled accounting statements.

## 10. Exact steps to run from a clean clone

```bash
# no .env, no keys needed
docker compose up --build
# open http://localhost:3000
# if another app has cached http://localhost:3000, use http://localhost:3001

npm install     # local development only
npm test
npm start       # optional local Node run on port 3000

docker compose down      # stop; hisab-data volume keeps data
docker compose down -v   # stop AND delete data
```

First launch: choose English / हिंदी / मराठी, then sign up. Use **Tap and speak**, the dictation box plus **Send**, or type. Save only from the confirmation card. Settings has optional demo data load/remove.

## 11. Pitch-deck evidence

**Five strongest points**
1. Real Docker submission verified from a clean no-`.env` copy; container healthy on port 3000.
2. Four money concepts kept strictly separate; balances recalculate after edit/delete/undo.
3. Rule parser handles English, Hinglish, Hindi and Marathi with Indian number words and one-breath mixed transactions.
4. Three complete locales across the whole UI, including errors and demo data.
5. Ask lists the transactions behind every answer; XLSX/CSV export and demo data add real demo value.

**Five weakest points**
1. Speech accuracy depends on Chrome/Web Speech and was not testable with a real mic here.
2. Ask does not understand explicit calendar dates and is not a chatbot.
3. No `Close My Day`.
4. No HTTPS, backups or mobile-360 visual verification.
5. Single-container deployment with an in-memory login throttle.
