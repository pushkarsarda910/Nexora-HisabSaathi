# HisabSaathi — Technical Judge Q&A (25 Questions)

1. **Why not use an LLM for everything?**
   Small shopkeepers need predictable numbers and offline-capable speed. `server/parser.js` and `server/ask.js` are 100% deterministic, zero-cost, and work with no API key.

2. **How do you prevent an LLM from hallucinating financial totals?**
   `server/ask.js` and `server/db.js` never use an LLM for math. All totals come from SQL `SUM`/`COUNT` over integer paise (`amount_paise`).

3. **Why store amounts as `amount_paise` instead of floats?**
   To avoid IEEE-754 floating-point rounding bugs. The API converts paise to rupees at the boundary.

4. **What happens if the user double-taps "Save entries"?**
   The client disables `#review-save` and sends a unique `requestKey` (`state.entry.requestId`). On the server, `insertEntriesOnce` in `server/db.js` checks `save_requests(user_id, request_key)` and returns the already-saved result without inserting duplicates.

5. **Can one user see another user's data?**
   No. Every query for `entries`, `customers`, `save_requests`, and `day_closes` filters by `user_id = req.user.id`.

6. **How are passwords and sessions secured?**
   Passwords use `crypto.scryptSync` with a salt (`scrypt$...`). Sessions use random tokens whose SHA-256 hash is stored in `sessions.token_hash`, sent via `HttpOnly`, `SameSite=Lax` cookies.

7. **What is the biggest weakness of the auth system?**
   There is no password-reset flow, email verification, or multi-device session management UI.

8. **Why does Chrome's Web Speech API cut off after ~2 seconds?**
   Chrome stops `continuous = true` sessions after ~2s of silence. `createRecognizer` in `public/js/voice.js` transparently restarts the recognizer on `onend` and deduplicates overlapping words with `appendTranscript()`.

9. **What if the browser doesn't support Web Speech API (e.g. Firefox or offline)?**
   `voiceSupported()` returns `false`, and the user can type or use an external dictation tool (like Wispr Flow) in the text box.

10. **Is there any Wispr Flow API integration?**
    No. Wispr Flow simply types into the text box at the OS level; the app reads the box when the user taps **Send**. The one outside service that can run without a key is the **Assistant voice**: when it is on, the short reply text — which can include customer names and amounts — is sent from the server to Microsoft's Edge read-aloud service. It can be switched off in Settings, the browser voice is the fallback, and the app does not store the text.

11. **How do you handle mixed Hindi/Marathi/English names like "Ramesh" and "रमेश"?**
    `server/names.js` normalizes Latin and Devanagari variants into a single `name_norm` key so `customers` has one row per person.

12. **What if a sentence has two numbers in one clause?**
    `server/parser.js` flags it as an `ambiguous_amount` question and disables **Save entries** until the user picks or types the right amount.

13. **What if a sentence is half-finished (e.g. "Ramesh ko udhaar")?**
    `server/parser.js` returns a blocking question instead of guessing an amount.

14. **Why are sales never counted as cash received?**
    In Indian kirana bookkeeping, a sale can be cash or credit (`udhaar`). `cashIn` is strictly `payments received - expenses`.

15. **How does "Close My Day" work? Does it lock the books?**
    `closeDay()` in `server/db.js` saves a JSON snapshot into `day_closes`. Closing again refreshes the snapshot; entries remain editable.

16. **How does "Ask" understand dates like "29 October", "kal", or "pichle somvar"?**
    `server/ask.js` parses relative and explicit date phrases into `YYYY-MM-DD` ranges and queries `entries.occurred_on`.

17. **What are the limits of `server/parser.js`?**
    It is rule-based: unusual phrasing, complex nested clauses, or unsupported regional dialects outside its dictionaries may fall back to a question.

18. **What leaves the server, and when?**
    Optional AI only: with `OPENAI_API_KEY` or `LLM_API_KEY` set, transcripts may go to an OpenAI-compatible endpoint; on failure `server/llm.js` falls back to `server/parser.js` and labels the result `AI unavailable — built-in parser`. Separately, when **Assistant voice** is on (the default), the short spoken reply text — which can include customer names and amounts — is sent from the server to Microsoft's Edge read-aloud text-to-speech service. That service needs no key, is **not an official public API** and can fail; the app does not store the text, the browser `speechSynthesis` voice is the fallback, and the Settings switch turns replies silent.

19. **How is the Excel export generated?**
    Using `exceljs` in `server/index.js` (`/api/export/:kind`), producing `.xlsx` with column widths, formatted dates, and separate sheets (or UTF-8 BOM `.csv`).

20. **How do you separate demo data from real data?**
    `entries.is_demo = 1`. `DELETE /api/demo` deletes only `is_demo = 1` rows for that user.

21. **How is rate limiting handled?**
    `parseThrottle` in `server/index.js` throttles `POST /api/parse` requests.

22. **Is there a frontend build step?**
    No. `public/` uses plain HTML, CSS, and native ES modules.

23. **How is the UI translated?**
    `public/js/i18n.js` holds dictionaries for `en`, `hi`, and `mr`.

24. **What is NOT tested by `npm test`?**
    `npm test` (65 tests) covers `ask`, `commands`, `db`, `errors`, `names`, `parser`, the TTS cache/limits and the spoken-phrase builders in Node. Live browser microphone recording, the live voice service (Edge TTS and the `speechSynthesis` fallback), and visual layout are **not** covered by `npm test`.

25. **Can this run in Docker with zero configuration?**
    Yes. `docker compose up --build` starts it on port 3000 with SQLite persisted in the `hisab-data` volume and no `.env` required.
