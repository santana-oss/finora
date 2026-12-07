import type {
  Account,
  AccountBalance,
  Budget,
  Category,
  FinancialGoal,
  ISODate,
  Transaction,
  TransactionBundle,
  UUID
} from "@finora/core";

export interface AccountRepository {
  getById(id: UUID): Promise<Account | null>;
  list(includeArchived?: boolean): Promise<readonly Account[]>;
  save(account: Account): Promise<void>;
}

export interface CategoryRepository {
  getById(id: UUID): Promise<Category | null>;
  list(includeArchived?: boolean): Promise<readonly Category[]>;
  save(category: Category): Promise<void>;
}

export interface TransactionRepository {
  getBundleById(id: UUID): Promise<TransactionBundle | null>;
  listByDateRange(from: ISODate, to: ISODate): Promise<readonly TransactionBundle[]>;
  saveBundle(bundle: TransactionBundle): Promise<void>;
  voidAndReplace(originalId: UUID, replacement: TransactionBundle): Promise<void>;
}

export interface BudgetRepository {
  listByPeriod(period: string): Promise<readonly Budget[]>;
  save(budget: Budget): Promise<void>;
}

export interface FinancialGoalRepository {
  list(): Promise<readonly FinancialGoal[]>;
  save(goal: FinancialGoal): Promise<void>;
}

export interface BalanceQuery {
  getAccountBalance(accountId: UUID, asOfDate: ISODate): Promise<AccountBalance>;
}

export interface FinoraStorage {
  accounts: AccountRepository;
  categories: CategoryRepository;
  transactions: TransactionRepository;
  budgets: BudgetRepository;
  goals: FinancialGoalRepository;
  balances: BalanceQuery;
  close(): Promise<void>;
}
