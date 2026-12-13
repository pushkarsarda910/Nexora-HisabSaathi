# HisabSaathi — 15-Minute Chrome Hand-Test Checklist

Start the app (`npm start` → `http://localhost:3000`) in Chrome.

1. **First Launch & Language Switch**
   - Open `http://localhost:3000`.
   - **Expected**: Language selection screen appears (`English`, `हिंदी`, `मराठी`). Switch between Hindi and Marathi and check for any leftover English labels.
2. **Sign Up & Login**
   - Create a new account, then log out and log back in.
   - **Expected**: Lands on Home screen; wrong password shows a friendly error.
3. **Full Example Sentence (Typed)**
   - Go to Add/Speak, type: `Aaj total bikri 6000 hui, 5 bills. Ramesh ko 2000 udhaar, ek purane customer se 1000 mile, bijli 1500.` and tap **Send**.
   - **Expected**: Confirmation card shows 4 separate rows (Sale ₹6,000 / 5 bills, Credit ₹2,000 to Ramesh, Payment ₹1,000, Expense ₹1,500 electricity).
4. **Payment Classification (`"received 2000"`)**
   - Type `received 2000` and tap **Send**.
   - **Expected**: Classified as **Payment received**, not Sales.
5. **Similar Names Across Scripts**
   - Save an entry for `Ramesh`, then another for `रमेश`.
   - **Expected**: Customers tab merges them into one customer ledger.
6. **Double-Tap on Save (Idempotency)**
   - Double-tap **Save entries** quickly on a confirmation card.
   - **Expected**: Button disables on first tap; only **one** set of entries is saved.
7. **Microphone With >3s Pause (Hindi & Marathi)** *(not browser-tested)*
   - Switch to Hindi (`hi-IN`), tap mic, speak, pause for >3 seconds, then speak more. Repeat in Marathi (`mr-IN`).
   - **Expected**: Mic does not cut off after ~2s; transcript continues cleanly without duplicated words.
8. **Spoken Commands on Confirmation Card** *(not browser-tested)*
   - On the confirmation card, tap **Speak a command** and say `save`, `edit`, or `cancel` (or Hindi/Hinglish equivalents).
   - **Expected**: Triggers the matching action.
9. **Read-Back Toggle**
   - Enable **Read entries aloud** in Settings, then save an entry.
   - **Expected**: Browser speaks a short summary after saving.
10. **Close My Day**
    - On Home, tap **Close My Day**, then tap it again after adding/editing an entry.
    - **Expected**: Snapshot saves and refreshes timestamp/totals; entries remain editable.
11. **Insights in Reports**
    - Open **Reports** → check **What stands out**.
    - **Expected**: Shows best sales day, average sales/day, top expense category, and new udhaar.
12. **Ask With Explicit & Relative Dates**
    - In **Ask**, test `"29 October"`, `"kal"`, and `"pichle somvar"`.
    - **Expected**: Returns deterministic answer with supporting transactions listed underneath.
13. **Demo Data Load & Removal**
    - Settings → **Load demo data**, check **Demo** badges, then **Remove demo data**.
    - **Expected**: Only demo rows are added and removed; your real entries stay intact.
14. **Export (XLSX & CSV)**
    - Download Sales, Udhaar, or All as `.xlsx` and `.csv`.
    - **Expected**: Valid files download with formatted dates.
15. **Mobile Layout at 360 px Width**
    - Open Chrome DevTools → Toggle Device Toolbar → set width to `360px`.
    - **Expected**: No horizontal scrollbar; buttons and cards fit cleanly.
