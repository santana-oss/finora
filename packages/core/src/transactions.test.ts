import { describe, expect, it } from "vitest";
import type { TransactionBundle, TransactionStatus } from "./types";
import { assertCanTransitionStatus, assertPostedTransactionImmutable } from "./transactions";
import { DomainValidationError } from "./validation";

const postedBundle: TransactionBundle = {
  transaction: {
    id: "transaction-1",
    transactionType: "expense",
    amountMinor: 1000,
    categoryId: "food",
    occurredOn: "2026-02-10",
    description: "Lunch",
    status: "posted",
    createdAt: "2026-02-10T10:00:00.000Z",
    updatedAt: "2026-02-10T10:00:00.000Z"
  },
  entries: [{
    id: "entry-1",
    transactionId: "transaction-1",
    accountId: "account-1",
    direction: "outflow",
    amountMinor: 1000,
    createdAt: "2026-02-10T10:00:00.000Z"
  }]
};

describe("transaction status and immutability", () => {
  it.each([
    ["planned", "posted"],
    ["planned", "void"],
    ["posted", "void"],
    ["planned", "planned"],
    ["posted", "posted"],
    ["void", "void"]
  ] as const)("allows %s -> %s", (current, next) => {
    expect(() => assertCanTransitionStatus(current, next)).not.toThrow();
  });

  it.each([
    ["void", "posted"],
    ["void", "planned"],
    ["posted", "planned"]
  ] as const)("rejects %s -> %s", (current, next) => {
    expect(() => assertCanTransitionStatus(current as TransactionStatus, next)).toThrowError(DomainValidationError);
  });

  it("allows voiding a posted transaction without changing its financial fields", () => {
    const replacement = {
      ...postedBundle,
      transaction: { ...postedBundle.transaction, status: "void" as const, updatedAt: "2026-02-11T10:00:00.000Z" }
    };
    expect(() => assertPostedTransactionImmutable(postedBundle, replacement)).not.toThrow();
  });

  it("rejects editing the amount of a posted transaction", () => {
    const replacement = {
      ...postedBundle,
      transaction: { ...postedBundle.transaction, amountMinor: 2000, status: "void" as const }
    };
    expect(() => assertPostedTransactionImmutable(postedBundle, replacement)).toThrowError(DomainValidationError);
  });

  it("rejects changing a posted transaction without voiding it", () => {
    const replacement = {
      ...postedBundle,
      transaction: { ...postedBundle.transaction, description: "Changed" }
    };
    expect(() => assertPostedTransactionImmutable(postedBundle, replacement)).toThrowError(DomainValidationError);
  });
});
