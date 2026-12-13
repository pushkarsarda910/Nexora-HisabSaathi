# HisabSaathi — 60-Second Live Demo Script

**Setup before starting:** App open on Home screen (logged in, clean or demo data ready, Hindi or English selected).

- **0:00–0:10 | Hook & Home**
  - Show Home screen: *"HisabSaathi is a voice-first bookkeeping app for Indian kirana shops. Notice sales, udhaar, and expenses stay strictly separate—sales are never counted as cash received."*
- **0:10–0:28 | One-Breath Multi-Transaction Entry**
  - Tap **Tap and speak** (or **or type**) and enter:
    `Aaj total bikri 6000 hui, 5 bills. Ramesh ko 2000 udhaar, ek purane customer se 1000 mile, bijli 1500.`
  - Tap **Send**.
  - Point to the confirmation card: *"One sentence splits into four separate entries—Sale ₹6,000, Udhaar ₹2,000 to Ramesh, Payment ₹1,000, and Electricity ₹1,500. Nothing is saved until I confirm."*
- **0:28–0:38 | Save & Read-Back / Close My Day**
  - Tap **Save entries** (or use **Speak a command** → `"save"`).
  - Back on Home, tap **Close My Day** to show the daily snapshot.
- **0:38–0:50 | Deterministic Ask**
  - Open **Ask** and enter: `Ramesh ka kitna baaki hai?` or `kal kitni bikri hui?`
  - *"Zero AI hallucination—answers come straight from SQLite with the exact supporting transactions listed underneath."*
- **0:50–0:60 | Reports, Insights & Export**
  - Open **Reports** → show **What stands out** (Insights) and the **Export (.xlsx)** button.
  - *"Works out of the box with no API key, no build step, and full per-user isolation."*
