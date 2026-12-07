import type { Account, AccountBalance, TransactionBundle, ISODate } from "./types";
import { addMinorAmounts, assertSafeMinorAmount } from "./money";

export function calculateAccountBalance(
  account: Account,
  bundles: readonly TransactionBundle[],
  asOfDate: ISODate
): AccountBalance {
  assertSafeMinorAmount(account.openingBalanceMinor, "openingBalanceMinor");
  let balance = account.openingBalanceMinor;

  for (const { transaction, entries } of bundles) {
    if (transaction.status !== "posted" || transaction.occurredOn > asOfDate) continue;
    for (const entry of entries) {
      if (entry.accountId !== account.id) continue;
      const delta = entry.direction === "inflow" ? entry.amountMinor : -entry.amountMinor;
      balance = addMinorAmounts(balance, delta);
    }
  }

  return { accountId: account.id, asOfDate, balanceMinor: balance };
}
