const MAX_SAFE = Number.MAX_SAFE_INTEGER;

export function assertSafeMinorAmount(value: number, field = "amountMinor"): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${field} must be a safe integer number of kopecks`);
  }
}

export function assertPositiveMinorAmount(value: number, field = "amountMinor"): void {
  assertSafeMinorAmount(value, field);
  if (value <= 0) throw new RangeError(`${field} must be greater than zero`);
}

export function assertNonNegativeMinorAmount(value: number, field = "amountMinor"): void {
  assertSafeMinorAmount(value, field);
  if (value < 0) throw new RangeError(`${field} must not be negative`);
}

export function addMinorAmounts(left: number, right: number): number {
  assertSafeMinorAmount(left, "left");
  assertSafeMinorAmount(right, "right");
  const result = left + right;
  if (!Number.isSafeInteger(result) || Math.abs(result) > MAX_SAFE) {
    throw new RangeError("Monetary total exceeds JavaScript safe integer range");
  }
  return result;
}

export function formatRubles(amountMinor: number, locale = "ru-RU"): string {
  assertSafeMinorAmount(amountMinor);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amountMinor / 100);
}
