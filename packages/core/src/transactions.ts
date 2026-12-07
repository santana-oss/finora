import type { TransactionBundle, TransactionStatus } from "./types";
import { DomainValidationError } from "./validation";

export function assertCanTransitionStatus(
  current: TransactionStatus,
  next: TransactionStatus
): void {
  if (current === next) return;
  if (current === "planned" && (next === "posted" || next === "void")) return;
  if (current === "posted" && next === "void") return;
  throw new DomainValidationError(
    "INVALID_STATUS_TRANSITION",
    "Posted operations cannot be edited. Void the original and create a replacement."
  );
}

export function assertPostedTransactionImmutable(
  previous: TransactionBundle,
  next: TransactionBundle
): void {
  if (previous.transaction.status !== "posted") return;
  const a = previous.transaction;
  const b = next.transaction;
  const unchanged =
    a.id === b.id &&
    a.transactionType === b.transactionType &&
    a.amountMinor === b.amountMinor &&
    a.categoryId === b.categoryId &&
    a.occurredOn === b.occurredOn &&
    a.description === b.description &&
    a.createdAt === b.createdAt;

  if (!unchanged || b.status !== "void") {
    throw new DomainValidationError(
      "POSTED_TRANSACTION_IMMUTABLE",
      "A posted operation is immutable. Void it and create a replacement."
    );
  }
}
