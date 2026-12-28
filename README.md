# Leo Finance OS

[**Try the live example**](https://leoooo07.github.io/LeoFinanceOS/LeoFinanceOS.html) · [Test results](https://github.com/Leoooo07/LeoFinanceOS/actions/workflows/check.yml)

Start with nine entries. Check the two Blue Ink rows, then compare the two GST differences and the ₹85,600 closing balance.

![Sample view of LeoFinanceOS](./preview.jpg)

Review a ledger with seven offline tools. The app reads one CSV locally and uses integer paise. [Download the HTML](https://github.com/Leoooo07/LeoFinanceOS/releases/latest/download/LeoFinanceOS.html) · [Sample CSV](./sample.csv)

## Month-end review

1. **InvoiceGuard** groups repeated invoice IDs by party. Check for split payments before removing a duplicate.
2. **GSTBridge** compares pre-paired tax amounts from books and GSTR-2B. It does not match raw portal exports or determine eligibility.
3. **LedgerLens** flags unusual entries. **AuditIQ** ranks five inspection candidates by repeat, tax, amount and weekend indicators. This judgmental sample does not provide statistical assurance.
4. **ClosePilot** summarizes outstanding checks. **SpendScope** splits gross payments by category. **CashPilot** extrapolates average daily net cash movement over 7, 14 and 30 days. All rows, including flagged duplicates, contribute to totals.

## Input and limits

Use [the sample headers](./sample.csv) in UTF-8, one record per line. Use positive INR for receipts and negative for payments. Enter nonnegative GST values and use 0 when not applicable. Dates use YYYY-MM-DD. No quoted fields, embedded commas or thousands separators. Limit 3 MB and 10,000 rows. Exports are review reports, not reimport files. Use a trusted local copy for confidential records.

## Verify and contribute

Run `node --test test.cjs` on Node 24. [Contribution guide](./CONTRIBUTING.md) · [Report a problem with fictional data](https://github.com/Leoooo07/LeoFinanceOS/issues/new)

MIT licensed. Built and tested with OpenAI Codex assistance.
