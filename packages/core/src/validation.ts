import type { Category, TransactionBundle } from "./types";
import { assertPositiveMinorAmount, assertSafeMinorAmount } from "./money";

export class DomainValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DomainValidationError";
    this.code = code;
  }
}

export function validateTransactionBundle(
  bundle: TransactionBundle,
  categories: ReadonlyMap<string, Category>
): void {
  const { transaction, entries } = bundle;
  assertPositiveMinorAmount(transaction.amountMinor);

  const dateParts = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(transaction.occurredOn);
  if (!dateParts) throw new DomainValidationError("INVALID_DATE", "Operation date must use YYYY-MM-DD.");
  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (parsedDate.getUTCFullYear() !== year || parsedDate.getUTCMonth() !== month - 1 || parsedDate.getUTCDate() !== day) {
    throw new DomainValidationError("INVALID_DATE", "Operation date is not a valid calendar date.");
  }
  for (const entry of entries) assertPositiveMinorAmount(entry.amountMinor, "entry.amountMinor");

  if (transaction.transactionType === "income" || transaction.transactionType === "expense") {
    if (!transaction.categoryId) {
      throw new DomainValidationError("CATEGORY_REQUIRED", "Choose a category for this operation.");
    }
    const category = categories.get(transaction.categoryId);
    if (!category) throw new DomainValidationError("CATEGORY_NOT_FOUND", "The selected category does not exist.");
    if (category.categoryType !== transaction.transactionType) {
      throw new DomainValidationError("CATEGORY_TYPE_MISMATCH", "The category type does not match the operation.");
    }
    const expectedDirection = transaction.transactionType === "income" ? "inflow" : "outflow";
    if (
      entries.length !== 1 ||
      entries[0]?.direction !== expectedDirection ||
      entries[0]?.amountMinor !== transaction.amountMinor
    ) {
      throw new DomainValidationError("INVALID_ENTRY_SET", "Income and expense operations require one matching account entry.");
    }
  } else {
    if (transaction.categoryId !== null) {
      throw new DomainValidationError("TRANSFER_CATEGORY_FORBIDDEN", "Transfers cannot have an income or expense category.");
    }
    const [first, second] = entries;
    if (
      entries.length !== 2 ||
      !first || !second ||
      first.direction === second.direction ||
      first.amountMinor !== transaction.amountMinor ||
      second.amountMinor !== transaction.amountMinor ||
      first.accountId === second.accountId
    ) {
      throw new DomainValidationError("INVALID_TRANSFER_ENTRIES", "A transfer requires two equal entries on different accounts.");
    }
  }

  if (entries.some((entry) => entry.transactionId !== transaction.id)) {
    throw new DomainValidationError("ENTRY_TRANSACTION_MISMATCH", "An entry references a different transaction.");
  }
  if (entries.some((entry) => !entry.accountId)) {
    throw new DomainValidationError("ENTRY_ACCOUNT_REQUIRED", "Every entry must reference an account.");
  }
}
