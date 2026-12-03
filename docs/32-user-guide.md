# 32 — Spendy user guide

*Know where your money goes.* No screenshots are included in this repository; each step describes what you should see.

```mermaid
flowchart TD
    W[Welcome] -->|Continue with Google / Apple| H[Home]
    W -->|Continue as Guest| H
    H --> T[Transactions]
    H --> B[Budget]
    H --> A[Analytics]
    H --> P[Profile]
    H -->|+ button| ADD[Add transaction]
    P --> S[Settings]
    H --> U[Upcoming payments]
```

## 1. Getting started

1. First launch shows four onboarding slides (Track, Plan, Stay in control, Save smarter). Tap **Next** or **Skip**.
2. **Welcome** screen:
   - **Continue with Google** — creates/opens your account and enables cloud sync.
   - **Continue with Apple** (iPhone only).
   - **Continue as Guest** — explore with demo data. Nothing is uploaded, and everything is deleted when you leave guest mode or restart the app.

What you should see: Home with "Good morning, *name*!" (or *Guest* and a demo-data banner).

## 2. Home (dashboard)

- **Available balance** card — starting balance + income − expenses. Tap the **eye** to hide/show all amounts. If you haven't set a starting balance, the card says "Based on recorded transactions only" with a link to set one; otherwise it shows the **projected** balance after unpaid scheduled payments due in the next 30 days.
- **Income / Expenses / Budget left** tiles for this month.
- **Quick actions:** Expense, Income, Set budget, Upcoming, Reports.
- **This month:** net cash flow, upcoming total, budget used, savings goal progress.
- **Spending overview:** Categories (donut — tap a slice), This week (bars), Income vs expenses (last 6 months). Tap bars for values.
- **Upcoming payments** and **Recent transactions** — tap any item for details.
- The pill at the top shows sync status; tap it for details. Pull down to sync now.

## 3. Transactions

### Add
1. Tap the gold **+** button.
2. Choose **Expense** or **Income**, enter the amount (max 2 decimals), pick a **Category**, the **Date**, optional **Description**, **Payment method** and **Receipt** (Take photo / Choose image).
3. Tap **Save transaction**. What you should see: a short check-mark animation, then you return to the previous screen.

Errors appear under the field (e.g. "Amount must be greater than zero.", "Choose a category.").

### Find
Transactions tab: search by description, category, payment method or amount; filter All/Expenses/Income, This month/Last month/All time, and by category. Totals for the filtered list appear above.

### View, edit, delete
Tap a transaction → details (type, category, date, payment method, sync state, receipt). **Edit** or **Delete**. Deleting a transaction created by *Mark as paid* reopens that scheduled payment.

### Receipts
Tap the thumbnail to view full screen. Status: *Saved on device · uploads when online*, *Uploaded to cloud*, or *Upload failed · kept on device* with **Retry upload**. Guest receipts stay on the device temporarily.

## 4. Budget

1. Budget tab › **Add** (or Home › Set budget).
2. **Applies to:** *Overall (all expenses)* or a category.
3. Enter the **Monthly limit**, keep **Spending alerts** on and adjust thresholds (default `50, 75, 90, 100`).
4. Save. Each card shows spent vs limit, a progress bar (amber ≥ 90%, red when over) and what's left. Tap a card to edit or delete.

A budget is a limit, not money you have — it never changes your balance.

## 5. Upcoming and recurring payments

1. Home › **Upcoming** (or Profile › Upcoming payments) › **Add**.
2. Enter a name (e.g. *Internet bill*), amount, category, due date, **Repeats** (One-time, Daily, Weekly, Monthly, Yearly; "every N" and optional end date), notes, reminders (1 week, 3 days, 1 day before, on the due date) and an optional attachment.
3. Save. Status badges: **Upcoming**, **Due soon** (≤ 3 days), **Overdue**, **Paid**, **Cancelled**.

**Mark as paid:** open the payment › **Mark as paid** › choose the paid date and payment method › **Confirm payment**. Spendy records a real expense, updates your balance, and for repeating payments schedules the next one. It can't be recorded twice.

Other actions: **Edit**, **Cancel this payment** / **Reopen payment**, **Delete**.
**Recurring payments** lists each series with its next due date and an approximate monthly total.

## 6. Analytics and reports

- Choose **This week / This month / This year / Custom**.
- See income, expenses, net; category donut and highest-spending category; daily (or monthly) trend line; 6-month income vs expenses with a comparison to last month; savings progress.
- **Export** (signed-in users): Settings › Export reports or the Analytics **Export** button → choose a period → **Export CSV** or **Export PDF** → share or save via the system sheet.

## 7. Profile and Settings

- **Profile:** name, email, provider; links to everything below; **Log out** (warns if changes haven't synced; removes your data from this device) or **Leave guest mode**.
- **Settings › Profile:** change display name and profile photo (needs internet).
- **Appearance:** Light, Dark or Follow system — applies instantly.
- **Financial overview:** starting *or* current balance, optional monthly salary and extra income (private, not added to balance), monthly savings target, fallback monthly budget, default currency (PHP default). Can be PIN-protected.
- **Notifications:** turn on (permission is requested only now), choose payment reminders, overdue alerts, budget alerts, weekly check-in, whether amounts appear, and reminder time.
- **Categories / Payment methods:** add, rename, change icon/color; delete custom ones (categories in use can't be deleted).
- **PIN, biometrics & privacy:** hide balances, set/change/remove a 4–6 digit PIN, unlock with fingerprint/Face ID, protect Financial overview.
- **Sync & sessions:** connection, pending/failed counts, last sync, **Sync now**, and changes that were updated on another device (dismissable).
- **Privacy policy / Terms**, **Version**.
- **Credits:** Spendy is designed & developed by **@alexis2026** — the screen lists the team, the services powering the app and open-source licenses.
- **Delete account:** confirm, re-verify with Google/Apple; your account, synced records and uploaded receipts are permanently deleted.

## 8. Offline use

Everything except sign-in, profile photo changes and exports' sharing destinations works offline. Changes show a small cloud icon until synced; the header pill says *Offline · N pending*. When you're back online Spendy syncs automatically.

Next: back to the [README](../README.md) or [Quick start](00-quick-start.md)
