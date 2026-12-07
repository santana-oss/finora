import { describe, expect, it } from "vitest";
import type { Account, TransactionBundle } from "./types";
import { calculateAccountBalance } from "./balances";

const account: Account = {
  id: "account-1",
  name: "Main",
  accountType: "bank",
  openingBalanceMinor: 10000,
  currency: "RUB",
  isArchived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

function bundle(
  id: string,
  status: "planned" | "posted" | "void",
  occurredOn: string,
  accountId: string,
  direction: "inflow" | "outflow",
  amountMinor: number
): TransactionBundle {
  return {
    transaction: {
      id,
      transactionType: direction === "inflow" ? "income" : "expense",
      amountMinor,
      categoryId: "category-1",
      occurredOn,
      description: null,
      status,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z"
    },
    entries: [{
      id: `entry-${id}`,
      transactionId: id,
      accountId,
      direction,
      amountMinor,
      createdAt: "2026-01-01T00:00:00.000Z"
    }]
  };
}

describe("calculateAccountBalance", () => {
  it("adds posted inflows and subtracts posted outflows", () => {
    const bundles = [
      bundle("income", "posted", "2026-02-01", "account-1", "inflow", 5000),
      bundle("expense", "posted", "2026-02-02", "account-1", "outflow", 2500)
    ];
    expect(calculateAccountBalance(account, bundles, "2026-02-28").balanceMinor).toBe(12500);
  });

  it("excludes planned and void operations", () => {
    const bundles = [
      bundle("planned", "planned", "2026-02-01", "account-1", "inflow", 5000),
      bundle("void", "void", "2026-02-02", "account-1", "inflow", 7000)
    ];
    expect(calculateAccountBalance(account, bundles, "2026-02-28").balanceMinor).toBe(10000);
  });

  it("excludes posted operations after the selected date", () => {
    const bundles = [
      bundle("future", "posted", "2026-03-01", "account-1", "inflow", 5000)
    ];
    expect(calculateAccountBalance(account, bundles, "2026-02-28").balanceMinor).toBe(10000);
  });

  it("only counts entries belonging to the selected account", () => {
    const bundles = [
      bundle("other", "posted", "2026-02-01", "account-2", "inflow", 5000)
    ];
    expect(calculateAccountBalance(account, bundles, "2026-02-28").balanceMinor).toBe(10000);
  });

  it("allows an account balance to become negative", () => {
    const bundles = [
      bundle("expense", "posted", "2026-02-01", "account-1", "outflow", 15000)
    ];
    expect(calculateAccountBalance(account, bundles, "2026-02-28").balanceMinor).toBe(-5000);
  });
});
