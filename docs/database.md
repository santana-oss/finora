# Finora Data Model

**Status:** Proposed model with ledger design and physical storage drafts  
**Version:** 0.3.0  
**Last updated:** 2026-12-07  
**Scope:** Initial single-user, RUB-only release

This document defines the first relational data model for Finora. It is a design proposal, not an implemented or tested database schema. The physical SQLite and IndexedDB drafts are documented in [sqlite-schema.sql](./sqlite-schema.sql) and [indexeddb-schema.md](./indexeddb-schema.md). They are design artifacts, not implemented or tested storage adapters.

## 1. Design goals

- Keep financial records consistent across web and desktop.
- Represent income, expenses, and transfers without confusing transfers with income or spending.
- Store money exactly as integer kopecks.
- Support negative account balances.
- Allow future-dated planned operations without including them in actual balances.
- Support budgets at both parent-category and leaf-category levels without double-counting.
- Preserve the operation date separately from record creation and modification timestamps.
- Make account balances reproducible from the opening balance and posted operations.
- Support financial goals, analytics, and future forecasting.
- Avoid storing derived values as authoritative financial facts.

## 2. Core entities

### 2.1 Account

Represents a place where money is held, such as cash, a bank account, or a savings account.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| name | Text, required | User-visible account name |
| account_type | Enum | cash, bank, savings, other |
| opening_balance_minor | Integer | Initial balance in kopecks; negative values are allowed |
| currency | CHAR(3) | RUB in the first release |
| is_archived | Boolean | Archived accounts remain in historical reports |
| created_at | UTC timestamp | Record creation time |
| updated_at | UTC timestamp | Last modification time |

An account's current actual balance is calculated from its opening balance and posted transactions. It is not independently edited as a second source of truth. Negative balances are permitted; Finora does not impose a non-negative balance constraint or prevent an expense/transfer from exceeding available funds. The UI may show an overdraft warning, but that warning does not change the stored operation.

### 2.2 Category

Represents the classification of an income or expense.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| name | Text, required | Category name |
| category_type | Enum | income or expense |
| parent_id | UUID, nullable, foreign key to Category | Optional hierarchy |
| is_system | Boolean | Indicates a built-in category |
| is_archived | Boolean | Retain historical references |
| created_at | UTC timestamp | Record creation time |
| updated_at | UTC timestamp | Last modification time |

A category's type must match the type of transaction that references it. Parent and child categories must have the same type. Cycles in the hierarchy are forbidden.

### 2.3 Transaction

A transaction is one financial event. The initial model supports three kinds: income, expense, and transfer. It describes the event itself; the account-side effects are stored separately in Transaction Entries.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| transaction_type | Enum | income, expense, transfer |
| amount_minor | Positive integer | Event amount in kopecks |
| category_id | UUID, nullable FK to Category | Required for income/expense; null for transfer |
| occurred_on | Local calendar date | Date the event happened or is planned to happen |
| description | Text, nullable | User note or description |
| status | Enum | planned, posted, or void |
| created_at | UTC timestamp | Record creation time |
| updated_at | UTC timestamp | Last modification time |

### 2.4 Transaction Entry

A Transaction Entry represents one account-side effect of a transaction.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| transaction_id | UUID, required FK to Transaction | Parent financial event |
| account_id | UUID, required FK to Account | Account affected |
| direction | Enum | inflow or outflow |
| amount_minor | Positive integer | Amount in kopecks |
| created_at | UTC timestamp | Entry creation time |

Entry structure is determined by the parent transaction:

- Income: exactly one entry, direction inflow, amount equal to the transaction amount.
- Expense: exactly one entry, direction outflow, amount equal to the transaction amount.
- Transfer: exactly two entries, one outflow and one inflow, each equal to the transaction amount. The two entries must reference different accounts.
- A transaction cannot contain duplicate entries for the same account.
- Transaction Entries are the sole source of account balance movements. Do not also apply transaction-level amounts directly to balances.

#### Ledger integrity and lifecycle

- Every entry must reference an existing transaction and account.
- A transaction and its complete entry set must be created or changed atomically.
- A transaction must not become posted until its full, valid entry set exists. Posted events are immutable; corrections use void-and-replace.
- Planned transactions may be edited with their entries in one atomic operation. Planned entries do not affect actual balances.
- Posted transactions are immutable. To correct a posted event, void the original and create a replacement in one atomic workflow. This preserves the history of what was recorded and corrected.
- Voiding a posted transaction retains its entries, but those entries no longer affect actual balances or actual analytics.
- The application domain layer validates entry count, directions, matching amounts, distinct transfer accounts, category type, and account/category references. SQLite adds constraints and posting-time triggers where possible. IndexedDB relies on the shared domain validation and atomic multi-store transactions.

### 2.4 Budget

A budget sets a planned spending limit for an expense category in one calendar month. Budgets may be assigned to either a parent category or a leaf category.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| category_id | UUID, required FK to Category | Must reference an expense category; parent and leaf categories are both allowed |
| period | CHAR(7) | Month in YYYY-MM format |
| limit_minor | Non-negative integer | Planned limit in kopecks |
| created_at | UTC timestamp | Record creation time |
| updated_at | UTC timestamp | Last modification time |

A unique constraint on (category_id, period) prevents duplicate budgets for the same category and month. Actual spending for a leaf-category budget includes posted expenses assigned directly to that category. Actual spending for a parent-category budget includes posted expenses assigned to any descendant category, including nested descendants. Planned transactions are excluded from budget actuals and may be displayed separately as planned spending.

Parent and child budgets may coexist. In that case, the same expense can be reflected in the actuals of both its leaf-category budget and its ancestor-category budget. This is intentional: each budget measures a different scope. Finora must not add overlapping parent and child budget limits together as if they were independent parts of one total budget. Dashboard summaries must show the hierarchy or clearly distinguish category-level limits from an overall total.

### 2.5 Financial goal

Represents a target amount the user wants to save or reach.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| name | Text, required | Goal name |
| target_amount_minor | Positive integer | Target amount in kopecks |
| target_date | Local calendar date, nullable | Optional target date |
| status | Enum | active, completed, archived |
| created_at | UTC timestamp | Record creation time |
| updated_at | UTC timestamp | Last modification time |

A completed goal remains editable. The user may change its name, target amount, or target date, and may manually reopen it by changing its status to active. Archived goals remain available for historical reference. The relationship between goals and account balances must be specified before automatic progress tracking is implemented. Do not silently treat every transfer to a savings account as a goal contribution.

## 3. Balance and analytics rules

For an account A, the actual balance at date D is:

Opening balance + sum(posted inflow entries) - sum(posted outflow entries).

Include an entry only when its parent transaction has status = posted and occurred_on is on or before D. Planned and void transactions are excluded. Planned entries may be included in a separate projected balance, clearly labeled as a forecast rather than an actual balance.

This is the single canonical balance rule for every transaction type. Income, expense, and transfer logic must not be added again as separate balance adjustments, because that would double-count the entry effects.

For a period:
- Actual income includes posted income transactions.
- Actual expenses include posted expense transactions.
- Transfers are excluded from income and expenses.
- Net actual cash flow is income minus expenses.
- Budget actuals include posted expenses assigned directly to the budget category or, for a parent-category budget, to any descendant category.
- Planned income, expenses, and transfers are shown separately from actuals.
- Voided transactions are excluded from every financial aggregate.

All calculations must use integer kopecks internally. Formatting into RUB is a presentation concern. Rounding rules for ratios, averages, and forecasts must be explicitly defined in the analytics layer.

## 4. Relationships

- One Transaction has one or two Transaction Entries, according to its type.
- One Account has many Transaction Entries.
- One Transaction Entry belongs to exactly one Transaction and one Account.
- One Category can classify many income or expense Transactions.
- One Category can have a parent Category and multiple child Categories.
- One expense Category, whether parent or leaf, can have many monthly Budgets.
- FinancialGoal is initially independent of Account and Transaction; automatic contribution tracking is deferred.

## 5. Deletion and history policy

- Accounts and categories referenced by historical transactions should be archived, not hard-deleted.
- Posted transactions and their entries are immutable and should not be physically deleted. Corrections use void-and-replace.
- Budgets and goals may be deleted while they are still drafts or unused; behavior after use must be defined in application workflows.
- Foreign keys should use restrictive deletion behavior for financial history.
- Any future import or synchronization feature must define idempotency and duplicate detection before implementation.

## 6. Date and time conventions

- occurred_on is a calendar date, not a UTC timestamp. It represents the date shown in the user's financial records.
- created_at and updated_at are UTC timestamps.
- Reports use the user's selected calendar period. Timezone conversion must not shift a transaction from one calendar date to another.
- Month values use the exact YYYY-MM format.
- Future-dated planned operations use the same occurred_on field; their planned status distinguishes them from actual operations.

## 7. Indexes and constraints

Initial indexes should support:
- Transactions by occurred_on and status.
- Transactions by account_id, occurred_on, and status.
- Transactions by category_id, occurred_on, and status.
- Transfers by source and destination account.
- Budgets by (category_id, period) with uniqueness.
- Category parent lookup by parent_id.

Exact index definitions will be finalized for each storage engine. SQLite constraints and IndexedDB indexes must preserve the same logical invariants. Both implementations must allow negative account balances and support the planned transaction status.

## 8. Deferred capabilities

The following are intentionally not part of the initial schema:
- Multiple currencies and exchange rates.
- Recurring transactions and scheduled payments.
- Split transactions across multiple categories.
- Pending bank authorizations.
- Attachments and receipt images.
- Bank integrations and cloud synchronization.
- Automatic goal contribution attribution.
- Audit event history and multi-user access.

These features should be added only with explicit use cases and migration plans.

## 9. Confirmed product decisions

The following decisions were confirmed for the initial release:

1. **Negative account balances:** allowed. Finora does not enforce a non-negative balance.
2. **Future-dated operations:** allowed. They are represented as planned transactions and excluded from actual balances and actual analytics until posted.
3. **Budgets:** both parent-category and leaf-category budgets are supported. Overlapping limits must not be summed as a single total.
4. **Completed goals:** remain editable. Users can edit goal details and reopen a completed goal by changing its status to active.

## 10. Implementation checks

Before the physical schema is considered complete, tests must verify at least:

- Negative opening balances and balances below zero after posted expenses or transfers.
- Planned transactions do not affect actual balances, actual income/expense totals, or budget actuals.
- Posting a planned transaction includes it in actual calculations exactly once.
- Voiding a planned or posted transaction excludes it from actual calculations.
- Income, expense, and transfer entries follow their required count/direction/amount patterns.
- Transfers affect source and destination balances equally and do not affect income or expense totals.
- Posted financial events are immutable; corrections void the original and create a replacement.
- A transaction cannot be posted before its complete valid entry set exists.
- Parent-category budget actuals include descendant expenses; leaf-category budgets include only their own category.
- Parent and child budgets can coexist without being combined into a misleading aggregate.
- Completed goals can be edited and reopened.
- All money calculations remain exact in integer kopecks.

## 11. Physical storage drafts

The initial physical storage designs are:

- [SQLite schema](./sqlite-schema.sql): relational tables, foreign keys, CHECK constraints, indexes, category/budget validation triggers, and posting-time ledger validation.
- [IndexedDB schema](./indexeddb-schema.md): object stores, compound indexes, atomic multi-store write workflows, and application-enforced referential integrity.

The two adapters must implement the same domain contract even though IndexedDB does not provide relational constraints. Both must use the shared finance core for validation and calculation semantics.

