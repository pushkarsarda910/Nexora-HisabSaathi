# HisabSaathi — Submission QA Check

Strict QA pass. Every result below was produced by running a command, an API call, or a browser interaction on 2026-11-30. Anything not actually run is marked **NOT TESTED**.

## PART 1 — Hackathon rules

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `docker-compose.yml` exists and exposes a port | **PASS** | File contains `ports: - 3000:3000` (plus `3001:3000`). |
| 2 | Clean copy, no `.env`, no `node_modules`, `docker compose up --build` starts and shows real app | **PASS** | Copied source to `%TEMP%\opencode\qa-clean-clone` excluding `node_modules`, `data`, `.git`. Verified `.env=False`, `node_modules=False`. `docker compose up --build` completed, container `hisabsaathi` Up (healthy), `0.0.0.0:3000->3000/tcp`. `curl /` returned `<title>HisabSaathi — Bolke hisab rakho</title>` and `Choose your language`; `/api/health` returned `{"ok":true,"engine":"demo","version":"1.0.0"}`. |
| 3 | Starts with no secret keys; key-dependent features labelled | **PASS** | `/api/config` returned `{"mode":"demo","configured":false,"labelKey":"engineDemo"}`. UI showed `Demo mode: built-in parser`. Ask is labelled `Built-in answers`. Optional AI cleanup is only used when a key is configured and is labelled `AI transcript cleanup · model` in code; no key was set in this test. |
| 4 | `.env.example` has placeholder values only | **PASS** | All entries commented; e.g. `# OPENAI_API_KEY=`, `# LLM_MODEL=gpt-4o-mini`, `# COOKIE_SECURE=0`. |
| 5 | `.gitignore` excludes `.env` and `node_modules`; secret scan | **PASS** | `.gitignore` contains `node_modules/`, `.env`, `.env.*`, `!.env.example`. No `.git` folder exists (no git history to scan). Scanned `server/`, `public/`, `README.md`, `tests/` with patterns for `sk-...`, `api_key=`, `password=`, `token=`, `Bearer`, `secret=`. Only matches were UI label strings such as `password: 'Password'` and the optional env variable names. No real API key, token or stored password found. Third-party emails appear only inside `node_modules`, which is excluded from submission. |
| 6 | Original code >= 300 lines | **PASS** | 8,209 lines / 29 source files (excluding `node_modules`, lock file, generated DB). JS 6,772 (18 files), HTML 419, CSS 800, Dockerfile 23, compose YML 23, README 81, SVG 16, manifest 20, package.json 20, dotfiles 35. |
| 7 | README run steps from clean clone | **PASS** | README has `docker compose up`, open `http://localhost:3000`, local `npm install && npm start`, env table and data-reset commands. |
| 8 | No large/unnecessary files or personal data | **PASS** | No file >1 MB outside `node_modules`. Source scan found only `localhost:3000` in README; no personal paths/emails in authored files. |

## PART 2 — Functional tests

| # | Test | Result | Actual result |
| --- | --- | --- | --- |
| 1 | Auth | **PASS** | Signup of `qa_c`, `qa_d` returned 201. Wrong password returned 401. Correct login 200. Logout then `/api/me` returned 401. Direct DB query showed `password_hash` prefix `scrypt$`, length 178, plaintext not present. |
| 2 | Data isolation | **PASS** | User A: outstanding ₹5,000, recent contains Ramesh. User B: outstanding ₹7,000, no Ramesh entry. (First attempt failed because my script logged B into A's client; corrected script with separate clients passed.) |
| 3 | Language switching | **PASS** | Browser set to Hindi and Marathi; scanned Home, Ask, Customers, Reports, Settings and entry sheet. No translated-label misses found. Only remaining English text was the proper noun **“Wispr Flow”**. All 195 UI keys present in all three languages. |
| 4a | Parser English example | **PASS** | `sale 6000 / 5 bills`, `credit 2000 / Ramesh`, `payment 1000` (non-blocking missing-name question), `expense 1500 / electricity`. |
| 4b | Parser long English example | **PASS (after fix)** | Initially `paid 1500 for electricity` became a payment from fake customer `For Electricity`. Fixed; now sale 6000/5 bills, credit 2000/Ramesh, payment 1000, expense 1500/electricity. |
| 4c | Hindi Devanagari | **PASS** | `आज बिक्री ६००० रुपये, रमेश को २००० उधार, वीज १५०० खर्च` → sale 6000, credit 2000/रमेश, expense 1500/electricity. |
| 4d | Marathi Devanagari | **PASS** | `आज एकूण विक्री सहा हजार, रमेशला दोन हजार उधार, वीज दीड हजार` → sale 6000, credit 2000/रमेश, expense 1500/electricity. |
| 4e | Number words | **PASS** | `dedh hazaar` 1500, `paanch sau` 500, `dhai hajar` 2500, `ek lakh` 100000, `6k` 6000. Each returned an `unknown_kind` question because no transaction context was given — correct behaviour. |
| 4f | `received 2000` | **PASS** | Payment 2000, party null, question `missing_customer_name` (non-blocking). Nothing guessed. |
| 4g | Similar names | **PASS (after fix)** | With customers Ramesh/Rameshkumar, `Ramseh ko 2000 udhaar` returned blocking `similar_name` question. Threshold lowered from 0.70 to 0.66. |
| 4h | Dates | **PASS (after fix)** | `aaj` → 2026-11-30; `kal` → 2026-11-29 + blocking `ambiguous_date`; `parso` → 2026-11-28 + question; `pichle somvar` → 2026-11-23 + `ambiguous_date` with hint `lastMonday` (previously silently today, fixed). |
| 4i | Dictation-style, no punctuation, fillers | **PASS** | `actually today sale 6000 hmm bijli 1500 ramesh ko 2000 udhaar` → sale 6000, expense 1500/electricity, credit 2000/Ramesh, no questions. |
| 5 | Confirmation card | **PASS** | Browser: home recent count stayed 2 after parse; review shown; Cancel left count 2; Edit changed preview amount to ₹1,500; Save increased count to 3. |
| 6 | Kind separation | **PASS** | Parser produced four distinct kinds for the required example; sales never entered payments in totals. API totals: sales 6000, payments 1000, credit 2000, expenses 1500. |
| 7 | Customer balance and history | **PASS** | Fresh customer: credit ₹2,000 then payment ₹500 → outstanding ₹1,500; history had 2 entries (`payment`, `credit`). |
| 8 | Edit / delete / undo | **PASS** | Edit credit 5000→2500 updated home outstanding 5000→2000. Delete removed entry and outstanding →0. Undo removed a newly saved sale; ID absent from report. |
| 9 | Ask tab | **PASS (after addition)** | `Kal kitna kamaya?` → `yesterday sales: ₹3,000 · 2 bills`; `Kis kis se paisa lena hai?` → names and amounts; no-data user → `I could not find any entries for that period yet.` Totals computed by SQL in `db.sumKind`, not AI. API now returns `transactions` with date/type/customer/amount; browser rendered `Entries used → 30 Nov · Sales · ₹4,100 · Demo` and, with no data, `No saved records were used for this answer.` |
| 10 | Reports | **PARTIAL — FAIL for Close My Day** | Daily/weekly/monthly API totals matched raw saved entries; chart rendered 1 column for today with data; Excel/CSV export returned HTTP 200 with valid files. **FAIL:** no `Close My Day` feature exists in source or UI. |
| 11 | Demo mode / seeded data | **PASS (after addition)** | Engine label `Demo mode: built-in parser`; Ask `Built-in answers`; no claim of live AI/voice. Optional Settings **Load demo data** inserted 15 demo rows over 14 days (Ramesh/Suresh/Meena, electricity/rent/supplies/salary). All 15 rows had `isDemo=true` and note `Demo`; banner `Demo data is on` shown; **Remove demo data** deleted exactly 15 and restored sales/outstanding to 0. |
| 12 | Mic denial / unsupported | **PASS for code path; real mic NOT TESTED** | Browser reported `permission=denied`, `getUserMedia=NotAllowedError`; app showed Marathi message `मायक्रोफोनची परवानगी बंद आहे...`, focused text input, and label `स्पीच इंजन: ब्राउज़र`. SpeechRecognition object exists. Real microphone accuracy: **NOT TESTED**. |
| 13 | Dictation text box | **PASS** | Put text in box, waited 700 ms: review and loading stayed hidden. After Send: review shown with 1 row. |
| 14 | Errors | **PASS** | Empty parse → 400 `empty_text`; nonsense → `nothing_understood` and 0 records; amount 1e12 → 400 `invalid_amount`; amount -5 → 400 `invalid_amount`; 5,000-char text sliced to 2,000; two identical API saves created two IDs (no server idempotency), but browser double-click on Save produced only one saved entry because the button disables synchronously. |
| 15 | Mobile 360 px layout | **NOT TESTED** | No viewport-resize/device-emulation tool available in this session. CSS has a `@media (max-width: 360px)` block, but it was not visually verified. |
| 16 | Persistence | **PASS** | `docker compose down` then `up` on the clean-copy project; after restart `/api/health` 200 and customer Govind still had outstanding ₹1,500 with 2 entries, identical to before restart. |

## PART 3 — Fixes made during QA

Ranked by severity. No new features were added; these were defects or wording/matching failures found by the tests above.

### Blocks submission
- None. All PART 1 hackathon rules passed.

### Hurts the demo
1. **Expense misclassified as payment** (`paid 1500 for electricity` → fake customer `For Electricity`). Fixed in `server/parser.js`: category + `paid`/`for` now forces expense; `for` added to name stopwords.
2. **`pichle somvar` silently became today.** Fixed: previous-Monday detection, date `2026-11-23` and blocking `ambiguous_date` with options.
3. **Similar-name typo `Ramseh` not questioned.** Fixed: similarity threshold 0.66.
4. **Ask fallback for `kamaya` / `paisa lena`.** Fixed: added `kamaya`, `kamai`, `income`, `aay`, `lena`, `paisa`, `पैसा` to Ask word sets; no-data users now get the plain “could not find any entries” answer; `kitna udhaar diya` now returns total credit.

### Minor / not fixed
- No `Close My Day` feature (requested in the PART 2 checklist but never built; not added during this QA pass).

### Re-run after fixes
- `npm test`: **20/20 passing** (local source).
- Parser cases 4a–4i re-run: all PASS as listed above.
- Ask questions re-run after rebuilding the container: results listed in row 9.
- Container rebuilt from clean copy and healthy: `/api/health` 200.

## PART 4 — Verdict

**READY TO SUBMIT.**

Reason: every hackathon rule check passed, a clean no-`.env` Docker build starts the real app on port 3000, all core money flows were verified, and the two requested additions (Ask transaction lists, demo dataset with badges/banner/removal) were implemented and verified. The only remaining FAIL is `Close My Day`, which was never built and was not added during this pass.

Must be checked by hand: real microphone accuracy, and 360 px mobile layout.
