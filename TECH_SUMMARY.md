# HisabSaathi — Verified Technical Summary

Only facts verified during the 2026-11-30 QA pass, the 2026-12-12 finale-polish pass and the 2026-12-13 voice/privacy pass are recorded here. Docker was unavailable on 2026-12-12, so that pass ran with `node server/index.js` on port 3000; Docker files were not re-run.

## 1. Languages and frameworks

- Runtime: Node.js 22 in Docker (`node:22-bookworm-slim`).
- Server: Express 4, CommonJS. Database: `better-sqlite3` 12. Excel export: `exceljs`.
- Frontend: plain HTML, CSS and ES modules; no frontend build step.
- Auth: `crypto.scryptSync` password hashing; random session tokens stored as SHA-256 hashes in SQLite; HttpOnly `SameSite=Lax` cookie.

Authored source lines, excluding `node_modules` and `package-lock.json`:

| Type | Files | Lines |
| --- | ---: | ---: |
| JavaScript (`server/`, `public/js/`, `tests/`) | 20 | 8,071 |
| HTML | 1 | 448 |
| CSS | 1 | 844 |
| Markdown (README + tech summary) | 2 | 188 |
| Dockerfile + docker-compose.yml | 2 | 44 |
| JSON / manifest / SVG / dotfiles | 6 | 91 |
| **Total** | **31** | **9,686** |

That is well over the required ~300 lines of original code.

## 2. Speech engines and supported languages

- **Default: browser Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) with locales `en-IN`, `hi-IN`, `mr-IN`. The recogniser language is fixed from the language chosen at first launch or in Settings; there is deliberately no mid-speech switching. The UI says **Speech engine: browser**.
- **External dictation tools such as Wispr Flow:** they type into the large text box on the Add/Speak screen. The app reads that box only on **Send**. No Wispr API, SDK, key or network call exists in the repository. The help panel explains what to do without Wispr Flow: use the browser mic or type.
- **Optional AI transcript cleanup:** if `OPENAI_API_KEY` or `LLM_API_KEY` is set, voice-derived transcripts may be sent to an OpenAI-compatible chat endpoint for cleanup before parsing. It is labelled **AI transcript cleanup · {model}** and falls back to the original transcript on failure.
- **Spoken review commands:** the confirmation card accepts save, edit and cancel in English, Hindi and Hinglish. Matching lives in `public/js/commands.mjs` and is covered by unit tests; the live microphone path is **not browser-tested**.
- **Assistant voice (on by default):** the server posts the short spoken reply text — which can include customer names and amounts — to Microsoft's Edge read-aloud text-to-speech service (`node-edge-tts`; voices `en-IN-NeerjaNeural`, `hi-IN-SwaraNeural`, `mr-IN-AarohiNeural`) and plays the returned MP3. This service needs no key, is **not an official public API** and can fail or time out. The app does not store the text; common phrases are kept only in an in-memory cache. On failure the browser's `window.speechSynthesis` speaks instead, and if no voice exists the reply is text-only. The Settings switch turns replies silent. Verified live: `/api/tts` returned valid `audio/mpeg` with the chosen Hindi and Marathi voices.
- Text parsing really supports **English, Hinglish, Hindi (Devanagari) and Marathi (Devanagari)**. Real microphone recognition accuracy, accents, noise and offline behaviour were **NOT TESTED** in this environment.

## 3. How text becomes records

- The default path is a **rule-based parser** (`server/parser.js`), not an AI model. It has dictionaries for Indian number words and scales (`dedh hazaar`, `paanch sau`, `dhai hajar`, `ek lakh`, `6k`), transaction keywords in three languages, clause splitting, date hints, customer-similarity questions and amount uncertainty.
- It separates sale, payment received, credit given and expense. A sale is never counted as cash received.
- Messy speech is handled explicitly: common ASR mishearings are corrected, immediately repeated chunks are collapsed, a half sentence returns a question instead of a guessed entry, and two amounts in one clause produce a blocking `ambiguous_amount` question with both candidates.
- If an API key is configured, `server/llm.js` can optionally clean the transcript and/or extract structured entries; its output is normalised into the same draft shape. On failure it falls back to rules and labels the result **AI unavailable — built-in parser**.
- Without a key: `/api/config` returns `engine.mode=demo`, `configured=false`, `labelKey=engineDemo`, and the UI says **Demo mode: built-in parser**. No feature claims live AI.

## 4. Database and per-user isolation

- SQLite file: `/app/data/hisab.db` in Docker (named volume `hisab-data`), or `data/hisab.db` locally via `DB_PATH`.
- Tables: `users`, `sessions`, `customers`, `entries`, `save_requests`, `day_closes`. `entries.is_demo` marks optional demo rows. `save_requests` gives a retried save the same result instead of duplicating rows; `day_closes` stores one snapshot per user and date.
- Amounts are stored as integer paise; the API exposes rupees.
- Every customer and entry row has `user_id`; all reads and writes filter by the authenticated `user.id`. Verified with two accounts: A saw only their ₹5,000 udhaar/Ramesh, B saw only their ₹7,000/Suresh.
- Customer identity is normalised across scripts: `Ramesh`, `रमेश` and `रमेशला` resolve to one customer; a startup migration merges older duplicates.
- Passwords verified in the database: prefix `scrypt$`, length 178, plaintext absent.

## 5. How totals are calculated

- Totals come from SQL `SUM`/`COUNT` in `server/db.js` (`sumKind`, `sumKindOn`, `customerBalances`, `customerLedger`, `report`) — never from an AI model.
- `cashIn = payments received − expenses`; sales are excluded from cash movement.
- Close My Day stores the same day's totals as a snapshot. Closing again replaces the snapshot; editing entries later does not lock the books.
- Verified after saving, editing, deleting and undoing entries: Home and Reports numbers recalculated immediately, and the Close My Day snapshot refreshed on a second close.

## 6. Export formats

- `/api/export/:kind?range=...&format=...`, where kind is `sales`, `udhaar` or `all`.
- **XLSX (default):** real Excel workbook from `exceljs`, with column widths, `dd mmm yyyy` date formatting, frozen header row, auto-filters and separate sheets (Sales, Udhaar, Customer ledger).
- **CSV:** UTF-8 with BOM; dates written as `30 Nov 2026` so Excel does not collapse them into `####`.
- Verified HTTP 200, valid XLSX `PK` signature, correct `Content-Disposition`, and CSV date rows.

## 7. External services and failure behaviour

| Service | Used for | Missing / slow / down |
| --- | --- | --- |
| Docker Hub | `node:22-bookworm-slim` base image | Build fails without network or cached image. Docker not re-run on 2026-12-12; files unchanged. |
| npm registry | `npm ci` during image build | Build fails without network or cache. Not tested offline. |
| Browser speech service (usually Google for Chrome) | Web Speech recognition | App reports denied/error/no-speech in the chosen language and offers the text box. Live permission and accuracy were not re-tested with a real microphone in this pass. |
| Microsoft Edge read-aloud TTS (no key) | Natural voice for the short assistant replies | Only when Assistant voice is on. Failure, timeout or no network → browser `speechSynthesis`, then silent text only. Receives the short reply text (may include customer names and amounts); the app does not store it and the Settings switch turns replies silent. Not an official public API. |
| OpenAI-compatible API (optional key) | Transcript cleanup / AI extraction | No key → built-in parser with Demo mode label. Key but failure → fallback with honest label. Live-key behaviour NOT TESTED. |
| Wispr Flow (optional external tool) | Dictation into the text box | No integration code; if absent, use browser mic or typing. |

## 8. Feature status

**Fully working (verified by running):**
signup/login/logout, wrong-password rejection, scrypt hashes, two-user isolation, three-language UI, rule parsing of English/Hinglish/Hindi/Marathi and spoken number words, one-breath multi-transaction splitting, repeated-chunk collapse, half-sentence questions, ambiguous-amount questions, confirmation with no save before Save, Edit/Cancel, save/edit/delete/undo, idempotent retried saves, friendly network/server/validation messages, customer balances and ledger, Home numbers, Ask answers with supporting transactions and explicit calendar dates, daily/weekly/monthly reports, What-stands-out insights, donut chart, Close My Day snapshots, XLSX/CSV export, optional demo dataset with badges/banner/removal, Send-only dictation text box, 360 × 800 layout with no horizontal overflow, persistence across restarts. `npm test` passes 65 of 65 tests.

**Partly working:**
- Voice: browser engine works only where mic permission is granted; the mic error paths and spoken command matcher are implemented and unit-tested, but real accuracy was NOT TESTED.
- Read-back: the natural server voice was verified live; the browser `speechSynthesis` fallback and voice quality differ by OS/browser.
- Close My Day: stores a summary snapshot only; it does not lock the day or file a report.

**Not built:**
inventory/stock/GST invoicing, HTTPS termination in the container, backup system, real XLSX formulas. Docker was not re-run in the 2026-12-12 pass because Docker was unavailable.

## 9. Known limitations

- Browser Web Speech accuracy is outside the app's control; noise, accents and offline use were NOT TESTED.
- The Assistant voice sends the short reply text (names and amounts may be included) from the server to Microsoft's Edge read-aloud service. That service is not an official public API and can fail; the app does not store the text. Turning the voice off keeps replies silent, and the browser voice is the fallback.
- The recogniser language is fixed from the UI language; Hinglish spoken while the app is in English is not auto-switched.
- Ask is deterministic code, not a chatbot. It accepts the explicit date forms and relative periods covered by its tests; unexpected phrasing falls back to a question or a generic period.
- The 360 × 800 layout was checked in headless Chrome (no horizontal overflow on Home, Reports, Ask and the entry sheet), not on a physical phone.
- Docker was not available on 2026-12-12; local Node verification used port 3000.
- Single container; in-memory login throttle resets on restart.
- No HTTPS by default and no backups.
- CSV/XLSX are data exports, not reconciled accounting statements.

## 10. Exact steps to run from a clean clone

```bash
# no .env, no keys needed
docker compose up --build
# open http://localhost:3000

npm install     # local development only
npm test
npm start       # optional local Node run on port 3000

docker compose down      # stop; hisab-data volume keeps data
docker compose down -v   # stop AND delete data
```

First launch: choose English / हिंदी / मराठी, then sign up. Use **Tap and speak**, the dictation box plus **Send**, or type. Save only from the confirmation card. Settings has optional demo data load/remove and the **Assistant voice** toggle (on by default; uses an online voice service and can be switched off for silence).

In the 2026-12-12 pass the app was started with `node server/index.js` on port 3000, because Git and Docker were not installed. `npm test` passed 65 of 65 tests after the 2026-12-13 voice pass.

## 11. Pitch-deck evidence

**Five strongest points**
1. Four money concepts kept strictly separate; balances recalculate after edit/delete/undo.
2. Rule parser handles English, Hinglish, Hindi and Marathi with Indian number words, one-breath mixed transactions, repeated chunks and ambiguous amounts.
3. Ask answers with the transactions behind them, now including explicit dates; Reports adds a plain-language insights block.
4. Close My Day gives a real end-of-day snapshot, and saves are idempotent so a double tap cannot duplicate a sale.
5. Three complete locales across the whole UI, XLSX/CSV export, demo data and the Assistant voice add demo value.

**Five weakest points**
1. Speech accuracy depends on Chrome/Web Speech and was not testable with a real mic here.
2. Ask is deterministic, not a chatbot.
3. Close My Day stores a summary snapshot only; it does not lock the day.
4. No HTTPS or backups; Docker was not re-run in this pass.
5. Single-container deployment with an in-memory login throttle.
