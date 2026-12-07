# Finora Data Model

**Status:** Proposed model with product decisions confirmed  
**Version:** 0.2.0  
**Last updated:** 2026-12-07  
**Scope:** Initial single-user, RUB-only release

This document defines the first relational data model for Finora. It is a design proposal, not an implemented or tested database schema. Physical SQLite and IndexedDB schemas must be derived from this model and covered by migrations and tests.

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

A transaction is one financial event. The initial model supports three kinds: income, expense, and transfer.

| Field | Type / rule | Notes |
|---|---|---|
| id | UUID, primary key | Stable identifier |
| transaction_type | Enum | income, expense, transfer |
| amount_minor | Positive integer | Amount in kopecks; never store a signed amount |
| account_id | UUID, nullable FK to Account | Required for income and expense; null for transfer |
| category_id | UUID, nullable FK to Category | Required for income and expense; null for transfer |
| source_account_id | UUID, nullable FK to Account | Required only for transfer |
| destination_account_id | UUID, nullable FK to Account | Required only for transfer |
| occurred_on | Local calendar date | Date the event happened or is planned to happen |
| description | Text, nullable | User note or description |
| status | Enum | planned, posted, or void |
| created_at | UTC timestamp | Record creation time |
| updated_at | UTC timestamp | Last modification time |

#### Transaction invariants

- amount_minor must be greater than zero.
- For income: account_id and category_id are required; transfer account fields must be null; category type must be income.
- For expense: account_id and category_id are required; transfer account fields must be null; category type must be expense.
- For transfer: source_account_id and destination_account_id are required and must differ; account_id and category_id must be null.
- All referenced accounts must exist. Archived accounts may remain valid for historical records.
- A planned transaction is an intended future operation. It is excluded from actual account balances, actual income/expense totals, and budget actuals. It may be included in clearly labeled planned cash-flow views and forecasts.
- A planned transaction can be marked posted when it actually occurs, or void if it is cancelled. Posting it makes it part of actual balances and analytics.
- A void transaction does not affect balances, budgets, or analytics.
- A transfer is one event with two account effects: decrease source balance and increase destination balance by the same amount. It is neither income nor expense.
- Editing a posted transaction must update the record atomically and recalculate affected derived views. A future audit-history feature may preserve revisions; it is not part of this initial schema.
- Future-dated records should normally be created with status planned. A posted transaction represents an operation that has actually occurred, even if the user enters it later with its historical occurred_on date.

The database must enforce rules that can be expressed with foreign keys, NOT NULL, CHECK, and unique constraints. Cross-table rules, such as category type matching transaction type, must also be enforced in the domain layer and tested. If needed, database triggers may provide an additional integrity layer.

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

For an account, the actual balance at a selected date is:

Opening balance + posted income - posted expenses - outgoing posted transfers + incoming posted transfers.

Only transactions with occurred_on on or before the selected date and status = posted are included. Planned transactions are excluded from actual balances, even when their planned date is on or before the selected date. They may be included in separate planned-balance or forecast views, clearly labeled as projections rather than actual balances.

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

- One Account has many income and expense Transactions.
- One Account can be the source of many Transfers and the destination of many Transfers.
- One Category can classify many income or expense Transactions.
- One Category can have a parent Category and multiple child Categories.
- One expense Category, whether parent or leaf, can have many monthly Budgets.
- FinancialGoal is initially independent of Account and Transaction; automatic contribution tracking is deferred.

## 5. Deletion and history policy

- Accounts and categories referenced by historical transactions should be archived, not hard-deleted.
- Transactions should be voided rather than physically deleted once posted.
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
- Transfers affect source and destination balances equally and do not affect income or expense totals.
- Parent-category budget actuals include descendant expenses; leaf-category budgets include only their own category.
- Parent and child budgets can coexist without being combined into a misleading aggregate.
- Completed goals can be edited and reopened.
- All money calculations remain exact in integer kopecks.
