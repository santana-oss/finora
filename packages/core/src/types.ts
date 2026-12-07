export type UUID = string;
export type ISODate = string; // YYYY-MM-DD
export type ISOTimestamp = string; // UTC ISO-8601

export type AccountType = "cash" | "bank" | "savings" | "other";
export type CategoryType = "income" | "expense";
export type TransactionType = "income" | "expense" | "transfer";
export type TransactionStatus = "planned" | "posted" | "void";
export type EntryDirection = "inflow" | "outflow";

export interface Account {
  id: UUID;
  name: string;
  accountType: AccountType;
  openingBalanceMinor: number;
  currency: "RUB";
  isArchived: boolean;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Category {
  id: UUID;
  name: string;
  categoryType: CategoryType;
  parentId: UUID | null;
  isSystem: boolean;
  isArchived: boolean;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Transaction {
  id: UUID;
  transactionType: TransactionType;
  amountMinor: number;
  categoryId: UUID | null;
  occurredOn: ISODate;
  description: string | null;
  status: TransactionStatus;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface TransactionEntry {
  id: UUID;
  transactionId: UUID;
  accountId: UUID;
  direction: EntryDirection;
  amountMinor: number;
  createdAt: ISOTimestamp;
}

export interface TransactionBundle {
  transaction: Transaction;
  entries: readonly TransactionEntry[];
}

export interface AccountBalance {
  accountId: UUID;
  asOfDate: ISODate;
  balanceMinor: number;
}

export interface Budget {
  id: UUID;
  categoryId: UUID;
  period: string; // YYYY-MM
  limitMinor: number;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface FinancialGoal {
  id: UUID;
  name: string;
  targetAmountMinor: number;
  targetDate: ISODate | null;
  status: "active" | "completed" | "archived";
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}
