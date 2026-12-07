# Finora IndexedDB Physical Schema

**Status:** Proposed version 1 design  
**Version:** 0.1.0  
**Last updated:** 2026-12-07  
**Scope:** Browser/PWA persistence adapter

This document defines the IndexedDB representation of the shared Finora domain model. It must preserve the same logical invariants as the SQLite schema in [sqlite-schema.sql](./sqlite-schema.sql). It is a design artifact, not an implemented or tested adapter.

## 1. Database identity and versioning

- Database name: `finora`
- Initial database version: `1`
- Object stores use UUID strings as their primary keys.
- Monetary values are JavaScript safe integers containing integer kopecks. Validate with `Number.isSafeInteger(value)` and the domain-specific positive/non-negative rule before writing.
- Dates are ISO calendar-date strings (`YYYY-MM-DD`); timestamps are UTC ISO-8601 strings.
- Currency is `RUB` for the first release.

IndexedDB does not provide relational foreign keys, SQL CHECK constraints, or multi-record constraints. The storage adapter and shared domain core must enforce references and invariants. All related writes must be performed in a single IndexedDB transaction spanning the required object stores.

## 2. Object stores

### 2.1 accounts

- Key path: `id`
- Record fields: `id`, `name`, `accountType`, `openingBalanceMinor`, `currency`, `isArchived`, `createdAt`, `updatedAt`
- Indexes:
  - `by-archived` on `isArchived`
  - `by-type` on `accountType`

Negative opening and current balances are allowed.

### 2.2 categories

- Key path: `id`
- Record fields: `id`, `name`, `categoryType`, `parentId` (nullable), `isSystem`, `isArchived`, `createdAt`, `updatedAt`
- Indexes:
  - `by-parent` on `parentId`
  - `by-type` on `categoryType`
  - `by-archived` on `isArchived`

The adapter must verify that a parent exists, has the same category type, and that changing a parent does not create a cycle.

### 2.3 transactions

- Key path: `id`
- Record fields: `id`, `transactionType`, `amountMinor`, `categoryId` (nullable for transfers), `occurredOn`, `description` (nullable), `status` (`planned`, `posted`, `void`), `createdAt`, `updatedAt`
- Indexes:
  - `by-date-status` on `[occurredOn, status]`
  - `by-status-date` on `[status, occurredOn]`
  - `by-category-date-status` on `[categoryId, occurredOn, status]`
  - `by-type-date-status` on `[transactionType, occurredOn, status]`

Transactions describe the financial event, not the individual account-side effect. Account references and directions are stored in transaction entries.

### 2.4 transactionEntries

- Key path: `id`
- Record fields: `id`, `transactionId`, `accountId`, `direction` (`inflow` or `outflow`), `amountMinor`, `createdAt`
- Indexes:
  - `by-transaction` on `transactionId`
  - `by-account` on `accountId`
  - `by-account-transaction` on `[accountId, transactionId]`

The adapter must ensure each entry references an existing transaction and account. A transaction must have exactly one matching entry for income (inflow) or expense (outflow), and exactly two matching entries for transfer (one inflow and one outflow), with each entry amount equal to the transaction amount.

### 2.5 budgets

- Key path: `id`
- Record fields: `id`, `categoryId`, `period` (`YYYY-MM`), `limitMinor`, `createdAt`, `updatedAt`
- Indexes:
  - `by-category-period` on `[categoryId, period]`, unique
  - `by-period` on `period`

The referenced category must exist and have type `expense`. Parent-category and leaf-category budgets are both supported.

### 2.6 financialGoals

- Key path: `id`
- Record fields: `id`, `name`, `targetAmountMinor`, `targetDate` (nullable), `status`, `createdAt`, `updatedAt`
- Indexes:
  - `by-status` on `status`
  - `by-target-date` on `targetDate`

Completed goals remain editable and may be reopened.

## 3. Atomic write workflows

### Create a planned or posted operation

1. Validate the transaction and all related account/category references in the domain layer.
2. Open one read-write IndexedDB transaction spanning `transactions` and `transactionEntries` (and any other stores required by the workflow).
3. Write the transaction initially as `planned`.
4. Write all required entries.
5. Read back or validate the complete entry set within the same transaction.
6. If the operation actually occurred, update status to `posted`; otherwise keep `planned`.
7. Commit the IndexedDB transaction. If any step fails, abort the whole transaction.

This workflow prevents a partially written transfer with only one side persisted.

### Void an operation

Update the transaction status to `void` in a read-write transaction. Keep its entries for history; they are ignored by actual-balance and actual-analytics queries.

### Correct a posted operation

Posted financial events should be immutable. To correct one, void the original event and create a replacement event in one atomic write workflow. This preserves an explainable history and avoids silently rewriting past balances. A dedicated audit log remains deferred.

### Edit planned operations

A planned transaction and its entries may be edited together in one read-write transaction. Revalidate the complete entry set before committing.

## 4. Balance calculation

For account `A` at date `D`:

`openingBalanceMinor(A) + sum(inflows) - sum(outflows)`

Include only entries whose parent transaction:
- has `status = posted`, and
- has `occurredOn <= D`.

Planned and void transactions are excluded. For projections, run a separate query that includes planned transactions in a clearly labeled planned balance; never mix projected and actual values in one unlabeled figure.

All aggregation is performed with integer safe-integer arithmetic. If any intermediate or final total is not a safe integer, fail the calculation and surface a controlled error rather than silently losing precision.

## 5. Index limitations and query strategy

IndexedDB indexes are not relational joins. For account balances and transaction reports:

1. Fetch relevant entries using `by-account` or `by-transaction`.
2. Fetch the associated transaction records by ID (batch with `getAll` where practical, or cursor iteration).
3. Filter by status and date in the adapter/domain query layer.
4. Aggregate integer kopecks in the shared finance core.

For parent-category budgets, resolve descendant category IDs from the category hierarchy, then aggregate posted expense transactions for those categories. Cache descendant sets only as rebuildable derived data; the category records remain authoritative.

## 6. Referential integrity and deletion

- Do not hard-delete accounts or categories referenced by financial history; archive them.
- Do not hard-delete posted transactions or their entries; void the transaction and retain entries.
- Before deleting an unused category, verify that no transaction or budget references it.
- Before deleting an account, verify that no entries reference it.
- Perform reference checks and the delete in the same read-write IndexedDB transaction across all relevant stores.
- If a referenced record exists, reject the deletion and require archival instead.

## 7. Migration strategy

- Increment the database version for every structural change.
- Use the IndexedDB `onupgradeneeded` transaction to create or alter object stores and indexes.
- Migrations must be deterministic, idempotent within the version-upgrade lifecycle, and tested against representative prior-version databases.
- Never silently discard financial records during migration.
- Keep the logical model and validation rules aligned with SQLite; platform-specific physical details may differ.

## 8. Required adapter tests

At minimum, test:
- Atomic creation of income, expense, and transfer operations.
- A failed second transfer entry aborts the whole operation.
- Planned and void transactions do not affect actual balances.
- Posting a planned operation includes it exactly once.
- Voiding a posted operation removes its effects from actual balances.
- Posted events cannot be silently edited; correction creates a voided original plus replacement.
- Negative balances are allowed.
- Parent and leaf budget aggregation follows the same rules as SQLite.
- Duplicate category/month budgets are rejected.
- Referenced accounts and categories cannot be deleted.
- Unsafe integer amounts and totals are rejected.
- Version upgrades preserve all records.
