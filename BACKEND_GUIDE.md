# HisabSaathi — Backend Guide

This guide explains how the backend works in plain English, based directly on the code in `server/`.

---

## 1. High-Level Architecture (Text Diagram)

```text
Browser (public/index.html + public/js/*.js)
  │
  │  HTTP + JSON (Same-Origin, HttpOnly cookie: hs_session)
  ▼
Express Server (server/index.js)
  ├── Auth & Sessions (server/auth.js)
  │     └── scrypt password hashing + SHA-256 session tokens
  ├── Parser & Optional AI (server/parser.js, server/llm.js, server/names.js)
  │     └── Rule-based parser (default) OR optional OpenAI-compatible cleanup/extraction
  ├── Deterministic Ask Engine (server/ask.js)
  │     └── Date/intent matching + SQL queries (no AI)
  ├── Assistant Voice (server/tts.js)
  │     └── Microsoft Edge read-aloud TTS (no key; optional, on by default)
  └── SQLite Database (server/db.js via better-sqlite3)
        └── users, sessions, save_requests, customers, entries, day_closes
```

---

## 2. API Endpoints (`server/index.js`)

| Method | Path | Purpose | Login Required? |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Returns `{ ok: true, db: true }` | No |
| `GET` | `/api/config` | Returns app config & AI engine mode (`demo` or configured model) | No |
| `POST` | `/api/auth/signup` | Creates a new user account, sets session cookie | No |
| `POST` | `/api/auth/login` | Verifies username/password, sets session cookie | No |
| `POST` | `/api/auth/logout` | Deletes session from DB and clears cookie | No |
| `GET` | `/api/me` | Returns current logged-in user (or `null` if not logged in) | No |
| `PATCH` | `/api/me` | Updates user preferences (e.g. `lang`) | Yes |
| `GET` | `/api/home` | Returns today's totals, recent entries, and day-close status | Yes |
| `GET` | `/api/day-close` | Returns Close My Day snapshot for a given date | Yes |
| `POST` | `/api/day-close` | Saves or refreshes the Close My Day snapshot | Yes |
| `POST` | `/api/parse` | Parses spoken/typed text into draft entries + questions (rate-limited) | Yes |
| `POST` | `/api/entries` | Saves confirmed entries (idempotent via `requestKey`) | Yes |
| `POST` | `/api/entries/undo` | Deletes the most recently saved batch of entries | Yes |
| `PATCH` | `/api/entries/:id` | Edits an existing entry belonging to the user | Yes |
| `DELETE` | `/api/entries/:id` | Deletes an entry belonging to the user | Yes |
| `GET` | `/api/demo/status` | Checks whether demo data is currently loaded for the user | Yes |
| `POST` | `/api/demo/load` | Inserts sample kirana demo entries for the user | Yes |
| `DELETE` | `/api/demo` | Removes only `is_demo = 1` entries for the user | Yes |
| `GET` | `/api/customers` | Lists all customers and their current udhaar balances | Yes |
| `GET` | `/api/customers/:id` | Returns a single customer's details and ledger | Yes |
| `POST` | `/api/customers/:id/payments` | Records a payment received from a specific customer | Yes |
| `GET` | `/api/reports` | Returns totals, trend, category breakdown, and customer balances | Yes |
| `GET` | `/api/export/:kind` | Downloads `sales`, `udhaar`, or `all` as `.xlsx` or `.csv` | Yes |
| `POST` | `/api/ask` | Answers a bookkeeping question deterministically from SQLite | Yes |
| `POST` | `/api/tts` | Speaks a short reply phrase (max 300 chars) with the natural voice; returns `audio/mpeg` | Yes |
| `GET` | `*` | Fallback: serves `public/index.html` for client-side routing | No |

---

## 3. Database Tables & Columns (`server/db.js`)

SQLite (`better-sqlite3`) stores all amounts in **integer paise** (`amount_paise`) to avoid floating-point rounding errors.

1. **`users`**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
   - `username` (TEXT NOT NULL UNIQUE COLLATE NOCASE)
   - `password_hash` (TEXT NOT NULL) — `scrypt$` hash
   - `lang` (TEXT NOT NULL DEFAULT `'en'`)
   - `created_at` (TEXT NOT NULL)
2. **`sessions`**
   - `token_hash` (TEXT PRIMARY KEY) — SHA-256 hash of the cookie token
   - `user_id` (INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE)
   - `created_at` (TEXT NOT NULL)
   - `expires_at` (TEXT NOT NULL)
3. **`save_requests`**
   - `user_id` (INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE)
   - `request_key` (TEXT NOT NULL)
   - `saved_json` (TEXT NOT NULL)
   - `created_at` (TEXT NOT NULL)
   - `PRIMARY KEY (user_id, request_key)`
4. **`customers`**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
   - `user_id` (INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE)
   - `name` (TEXT NOT NULL)
   - `name_norm` (TEXT NOT NULL) — script-normalized key (e.g. `Ramesh` and `रमेश` map to the same key)
   - `created_at` (TEXT NOT NULL)
   - `UNIQUE (user_id, name_norm)`
5. **`entries`**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
   - `user_id` (INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE)
   - `customer_id` (INTEGER REFERENCES `customers(id)` ON DELETE SET NULL)
   - `kind` (TEXT NOT NULL CHECK (`kind IN ('sale', 'payment', 'credit', 'expense')`))
   - `amount_paise` (INTEGER NOT NULL CHECK (`amount_paise > 0`))
   - `bill_count` (INTEGER)
   - `category` (TEXT)
   - `occurred_on` (TEXT NOT NULL) — `YYYY-MM-DD`
   - `note` (TEXT)
   - `raw_text` (TEXT)
   - `is_demo` (INTEGER NOT NULL DEFAULT `0`)
   - `created_at` (TEXT NOT NULL)
6. **`day_closes`**
   - `user_id` (INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE)
   - `closed_on` (TEXT NOT NULL)
   - `summary_json` (TEXT NOT NULL)
   - `created_at` (TEXT NOT NULL)
   - `PRIMARY KEY (user_id, closed_on)`

---

## 4. Step-by-Step: Spoken Sentence → Saved Entries

1. **Speech or Typing (`public/js/voice.js`, `public/js/app.js`)**:
   - The browser's Web Speech API (`createRecognizer` in `public/js/voice.js`) records in `en-IN`, `hi-IN`, or `mr-IN` and puts the transcript into the text box.
   - Nothing is parsed until the user taps **Send**.
2. **Parse Request (`POST /api/parse` in `server/index.js`)**:
   - Protected by `auth.requireAuth` and `parseThrottle`.
   - If an AI key (`OPENAI_API_KEY` or `LLM_API_KEY`) is set, `server/llm.js` can optionally clean the transcript or extract entries; otherwise (or on AI failure), `parseText()` in `server/parser.js` runs.
3. **Rule-Based Parsing (`server/parser.js`, `server/names.js`)**:
   - Cleans common ASR mishearings, collapses repeated chunks, splits one breath into clauses, converts Indian number words (`dedh hazaar`, `6k`, `ek lakh`), classifies each clause (`sale`, `payment`, `credit`, `expense`), normalizes customer names across Latin/Devanagari (`server/names.js`), and flags uncertain or ambiguous amounts as questions.
4. **Confirmation Card (`public/js/app.js`, `public/js/commands.mjs`)**:
   - The UI displays the draft rows. Nothing is in SQLite yet.
   - The user can tap **Save entries** or use **Speak a command** (`commandFromText` in `public/js/commands.mjs`).
5. **Idempotent Save (`POST /api/entries` in `server/index.js` → `insertEntriesOnce` in `server/db.js`)**:
   - The client sends `entries`, `rawText`, `localDate`, and a unique `requestKey` (`state.entry.requestId`).
   - `insertEntriesOnce(userId, entries, rawText, requestKey)` checks `save_requests` first; if `(user_id, request_key)` already exists, it returns the previously saved JSON without inserting duplicate rows.

---

## 5. Login, Sessions, and Per-User Isolation

- **Passwords (`server/auth.js`)**: Hashed with Node's `crypto.scryptSync` and a random salt, stored as `scrypt$...` in `users.password_hash`.
- **Sessions (`server/auth.js`)**: On login/signup, a random token is generated, its SHA-256 hash is stored in `sessions.token_hash`, and the raw token is sent in an `HttpOnly`, `SameSite=Lax` cookie (`hs_session`).
- **Isolation**: Every query in `server/db.js` for `entries`, `customers`, `save_requests`, and `day_closes` filters by `user_id = req.user.id`. One user can never read or modify another user's data.

---

## 6. How Ask, Close My Day, and Insights Calculate Numbers

- **Ask (`server/ask.js`)**:
  - Parses the question for intent (sales, udhaar, expenses, payments, cash in, or customer ledger) and date range (including `today`, `yesterday`, `parso`, `this week`, `last week`, `5 December`, `12/11/2026`, `5 tareekh`).
  - Runs deterministic SQL `SUM`/`COUNT` queries in `server/db.js` and returns the exact answer plus the list of supporting transactions. No AI is used.
- **Close My Day (`closeDay(userId, date)` in `server/db.js`)**:
  - Computes the day's sales, payments received, expenses, credit given, `cashIn = payments - expenses`, and entry count from `entries`, and upserts the JSON snapshot into `day_closes`. Closing again refreshes the snapshot without locking entries.
- **Insights (`renderInsights(report)` in `public/js/app.js`)**:
  - Uses the `/api/reports` payload (computed by SQL in `server/db.js`) to highlight the best sales day, average sales per day, top expense category, and new udhaar for the selected period.

---

## 7. Optional Parts & Fallback Behaviour

- **AI Key (`OPENAI_API_KEY` / `LLM_API_KEY`)**: Completely optional. Without it, `/api/config` reports `engine.mode = 'demo'` and the app uses `server/parser.js`. If a key is set but the API fails, it falls back to `server/parser.js` and labels the result `AI unavailable — built-in parser`.
- **Assistant voice (`server/tts.js`, on by default)**: when enabled, the server sends the short spoken reply text — which can include customer names and amounts — to Microsoft's Edge read-aloud text-to-speech service (`node-edge-tts`; voices `en-IN-NeerjaNeural`, `hi-IN-SwaraNeural`, `mr-IN-AarohiNeural`). It needs no key, is **not an official public API** and can fail or time out; the app does not store the text and only caches common phrases in memory. On failure the browser's `window.speechSynthesis` speaks instead, and if no voice exists the reply is text-only. The Settings switch turns replies silent.
- **Speech Engines**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) handles listening; `window.speechSynthesis` is the fallback for the Assistant voice. If listening is unavailable or offline, the app falls back to the text box.
