-- Finora initial SQLite schema
-- Design artifact: review before using in a production build.
-- Requires SQLite with foreign-key support. Enable PRAGMA foreign_keys = ON
-- on every connection. Store timestamps as UTC ISO-8601 text and dates as YYYY-MM-DD.

PRAGMA foreign_keys = ON;

CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  account_type TEXT NOT NULL CHECK (account_type IN ('cash', 'bank', 'savings', 'other')),
  opening_balance_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'RUB' CHECK (currency = 'RUB'),
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category_type TEXT NOT NULL CHECK (category_type IN ('income', 'expense')),
  parent_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('income', 'expense', 'transfer')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
  occurred_on TEXT NOT NULL CHECK (
    length(occurred_on) = 10
    AND occurred_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(occurred_on) IS NOT NULL
    AND date(occurred_on) = occurred_on
  ),
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('planned', 'posted', 'void')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (transaction_type IN ('income', 'expense') AND category_id IS NOT NULL)
    OR (transaction_type = 'transfer' AND category_id IS NULL)
  )
);

-- A transaction entry is one account-side effect of a financial event.
-- Income: one inflow. Expense: one outflow. Transfer: one outflow + one inflow.
CREATE TABLE transaction_entries (
  id TEXT PRIMARY KEY NOT NULL,
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  created_at TEXT NOT NULL,
  UNIQUE (transaction_id, account_id)
);

CREATE TABLE budgets (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  period TEXT NOT NULL CHECK (
    length(period) = 7
    AND period GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
    AND substr(period, 6, 2) BETWEEN '01' AND '12'
  ),
  limit_minor INTEGER NOT NULL CHECK (limit_minor >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (category_id, period)
);

CREATE TABLE financial_goals (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  target_amount_minor INTEGER NOT NULL CHECK (target_amount_minor > 0),
  target_date TEXT CHECK (
    target_date IS NULL OR (
      length(target_date) = 10
      AND target_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
      AND date(target_date) IS NOT NULL
      AND date(target_date) = target_date
    )
  ),
  status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_transactions_date_status
  ON transactions (occurred_on, status);
CREATE INDEX idx_transactions_category_date_status
  ON transactions (category_id, occurred_on, status);
CREATE INDEX idx_entries_account
  ON transaction_entries (account_id, transaction_id);
CREATE INDEX idx_entries_transaction
  ON transaction_entries (transaction_id);
CREATE INDEX idx_categories_parent
  ON categories (parent_id);
CREATE INDEX idx_budgets_period
  ON budgets (period);

-- Category hierarchy integrity: same type, no cycles.
CREATE TRIGGER categories_parent_type_insert
BEFORE INSERT ON categories
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN (SELECT category_type FROM categories WHERE id = NEW.parent_id) IS NULL
      THEN RAISE(ABORT, 'parent category does not exist')
    WHEN (SELECT category_type FROM categories WHERE id = NEW.parent_id) <> NEW.category_type
      THEN RAISE(ABORT, 'parent and child category types must match')
  END;
END;

CREATE TRIGGER categories_parent_type_update
BEFORE UPDATE OF parent_id, category_type ON categories
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN (SELECT category_type FROM categories WHERE id = NEW.parent_id) IS NULL
      THEN RAISE(ABORT, 'parent category does not exist')
    WHEN (SELECT category_type FROM categories WHERE id = NEW.parent_id) <> NEW.category_type
      THEN RAISE(ABORT, 'parent and child category types must match')
  END;
END;

CREATE TRIGGER categories_no_cycle_update
BEFORE UPDATE OF parent_id ON categories
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN EXISTS (
      WITH RECURSIVE descendants(id) AS (
        SELECT id FROM categories WHERE parent_id = NEW.id
        UNION ALL
        SELECT c.id FROM categories c JOIN descendants d ON c.parent_id = d.id
      )
      SELECT 1 FROM descendants WHERE id = NEW.parent_id
    ) THEN RAISE(ABORT, 'category hierarchy cycle')
  END;
END;

-- Budgets may target parent or leaf categories, but only expense categories.
CREATE TRIGGER budgets_expense_category_insert
BEFORE INSERT ON budgets
BEGIN
  SELECT CASE
    WHEN (SELECT category_type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
      THEN RAISE(ABORT, 'budget category must be an expense category')
  END;
END;

CREATE TRIGGER budgets_expense_category_update
BEFORE UPDATE OF category_id ON budgets
BEGIN
  SELECT CASE
    WHEN (SELECT category_type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
      THEN RAISE(ABORT, 'budget category must be an expense category')
  END;
END;

-- Category type must agree with the transaction type.
CREATE TRIGGER transactions_category_type_insert
BEFORE INSERT ON transactions
WHEN NEW.category_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN (SELECT category_type FROM categories WHERE id = NEW.category_id) IS NOT
      CASE NEW.transaction_type WHEN 'income' THEN 'income' WHEN 'expense' THEN 'expense' ELSE NULL END
      THEN RAISE(ABORT, 'transaction category type mismatch')
  END;
END;

CREATE TRIGGER transactions_category_type_update
BEFORE UPDATE OF transaction_type, category_id ON transactions
WHEN NEW.category_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN (SELECT category_type FROM categories WHERE id = NEW.category_id) IS NOT
      CASE NEW.transaction_type WHEN 'income' THEN 'income' WHEN 'expense' THEN 'expense' ELSE NULL END
      THEN RAISE(ABORT, 'transaction category type mismatch')
  END;
END;

-- Check the complete set of entries whenever a transaction becomes posted.
-- The application must create/update a transaction and its entries in one SQL transaction.
CREATE TRIGGER transactions_validate_posted
BEFORE UPDATE OF status ON transactions
WHEN NEW.status = 'posted'
BEGIN
  SELECT CASE
    WHEN NEW.transaction_type = 'income' AND (
      (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id) <> 1
      OR (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id AND direction = 'inflow' AND amount_minor = NEW.amount_minor) <> 1
    ) THEN RAISE(ABORT, 'income requires one matching inflow entry')
    WHEN NEW.transaction_type = 'expense' AND (
      (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id) <> 1
      OR (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id AND direction = 'outflow' AND amount_minor = NEW.amount_minor) <> 1
    ) THEN RAISE(ABORT, 'expense requires one matching outflow entry')
    WHEN NEW.transaction_type = 'transfer' AND (
      (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id) <> 2
      OR (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id AND direction = 'outflow' AND amount_minor = NEW.amount_minor) <> 1
      OR (SELECT COUNT(*) FROM transaction_entries WHERE transaction_id = NEW.id AND direction = 'inflow' AND amount_minor = NEW.amount_minor) <> 1
    ) THEN RAISE(ABORT, 'transfer requires matching inflow and outflow entries')
  END;
END;

-- Posted transaction entries are changed only through an application-managed
-- atomic edit workflow. Revalidate the transaction before committing the edit.
-- Do not run ad-hoc row mutations against posted financial history.

-- Canonical account balance query:
-- SELECT a.id, a.opening_balance_minor
--   + COALESCE(SUM(CASE
--       WHEN t.status = 'posted' AND t.occurred_on <= :as_of_date
--         THEN CASE e.direction WHEN 'inflow' THEN e.amount_minor ELSE -e.amount_minor END
--       ELSE 0 END), 0) AS balance_minor
-- FROM accounts a
-- LEFT JOIN transaction_entries e ON e.account_id = a.id
-- LEFT JOIN transactions t ON t.id = e.transaction_id
-- GROUP BY a.id;
