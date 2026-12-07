import { describe, expect, it } from "vitest";
import type { Category, TransactionBundle } from "./types";
import { DomainValidationError, validateTransactionBundle } from "./validation";

const incomeCategory: Category = {
  id: "income-category",
  name: "Salary",
  categoryType: "income",
  parentId: null,
  isSystem: false,
  isArchived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

const expenseCategory: Category = {
  ...incomeCategory,
  id: "expense-category",
  name: "Food",
  categoryType: "expense"
};

function makeBundle(
  transactionType: "income" | "expense" | "transfer",
  overrides: Partial<TransactionBundle["transaction"]> = {},
  entriesOverride?: TransactionBundle["entries"]
): TransactionBundle {
  const transaction = {
    id: "transaction-1",
    transactionType,
    amountMinor: 10000,
    categoryId: transactionType === "income" ? incomeCategory.id : transactionType === "expense" ? expenseCategory.id : null,
    occurredOn: "2026-02-10",
    description: null,
    status: "posted" as const,
    createdAt: "2026-02-10T10:00:00.000Z",
    updatedAt: "2026-02-10T10:00:00.000Z",
    ...overrides
  };
  const entries = entriesOverride ?? (transactionType === "transfer"
    ? [
        { id: "entry-1", transactionId: transaction.id, accountId: "account-1", direction: "outflow" as const, amountMinor: 10000, createdAt: transaction.createdAt },
        { id: "entry-2", transactionId: transaction.id, accountId: "account-2", direction: "inflow" as const, amountMinor: 10000, createdAt: transaction.createdAt }
      ]
    : [{
        id: "entry-1",
        transactionId: transaction.id,
        accountId: "account-1",
        direction: transactionType === "income" ? "inflow" as const : "outflow" as const,
        amountMinor: 10000,
        createdAt: transaction.createdAt
      }]);
  return { transaction, entries };
}

describe("validateTransactionBundle", () => {
  const categories = new Map([
    [incomeCategory.id, incomeCategory],
    [expenseCategory.id, expenseCategory]
  ]);

  it("accepts a valid income", () => {
    expect(() => validateTransactionBundle(makeBundle("income"), categories)).not.toThrow();
  });

  it("accepts a valid expense", () => {
    expect(() => validateTransactionBundle(makeBundle("expense"), categories)).not.toThrow();
  });

  it("accepts a valid transfer with two accounts and no category", () => {
    expect(() => validateTransactionBundle(makeBundle("transfer"), categories)).not.toThrow();
  });

  it("rejects an invalid calendar date", () => {
    expect(() => validateTransactionBundle(makeBundle("income", { occurredOn: "2026-02-30" }), categories))
      .toThrowError(DomainValidationError);
  });

  it("rejects a category with the wrong operation type", () => {
    expect(() => validateTransactionBundle(makeBundle("income", { categoryId: expenseCategory.id }), categories))
      .toThrowError(DomainValidationError);
  });

  it("rejects an income entry with the wrong direction", () => {
    const entries = [{
      id: "entry-1",
      transactionId: "transaction-1",
      accountId: "account-1",
      direction: "outflow" as const,
      amountMinor: 10000,
      createdAt: "2026-02-10T10:00:00.000Z"
    }];
    expect(() => validateTransactionBundle(makeBundle("income", {}, entries), categories))
      .toThrowError(DomainValidationError);
  });

  it("rejects transfers to the same account", () => {
    const entries = [
      { id: "entry-1", transactionId: "transaction-1", accountId: "account-1", direction: "outflow" as const, amountMinor: 10000, createdAt: "2026-02-10T10:00:00.000Z" },
      { id: "entry-2", transactionId: "transaction-1", accountId: "account-1", direction: "inflow" as const, amountMinor: 10000, createdAt: "2026-02-10T10:00:00.000Z" }
    ];
    expect(() => validateTransactionBundle(makeBundle("transfer", {}, entries), categories))
      .toThrowError(DomainValidationError);
  });

  it("rejects an entry linked to another transaction", () => {
    const entries = [{
      id: "entry-1",
      transactionId: "different-transaction",
      accountId: "account-1",
      direction: "inflow" as const,
      amountMinor: 10000,
      createdAt: "2026-02-10T10:00:00.000Z"
    }];
    expect(() => validateTransactionBundle(makeBundle("income", {}, entries), categories))
      .toThrowError(DomainValidationError);
  });
});
