<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Architecture rules
- All money movement goes through SECURITY DEFINER Postgres functions (submit_deposit, review_deposit, request_withdrawal, review_withdrawal, cancel_withdrawal, adjust_customer_balance) — why: atomic, row-locked, audited, and the browser never writes ledger/deposit/withdrawal rows directly.
- Balances are never stored; they are derived from immutable, balanced `ledger_entries` via the `account_balances` view — why: double-entry integrity.
- Every ledger posting uses `post_transfer` with a unique idempotency key — why: prevents duplicate credits.
- Roles live only in `user_roles`, checked via has_role/is_staff/is_finance — why: avoid privilege escalation.
- Public site = top-level routes; customer area = `/_authenticated/app/*`; admin = `/_authenticated/admin` (server-enforced by RLS + function checks).
- Investment execution is never simulated; a request is "completed" only with a real provider reference.
- Retirement Savings balances live in the `user_retirement` ledger account, moved only via open_retirement_account / retirement_contribute / retirement_withdraw — why: same atomic, idempotent ledger guarantees as other money movement.
- Bank transfers use separate tables (company_bank_accounts, bank_deposits, customer_bank_accounts) and functions (submit_bank_deposit, review_bank_deposit, request_bank_withdrawal); receipts live in the private `transfer-proofs` bucket under `<user_id>/` — why: credit only after staff confirm money arrived, reusing the same ledger/withdrawal approval flow.
- Retirement statements are built in the browser from ledger entries (`src/lib/statement.ts`) — why: no stored balances, always matches the ledger.
