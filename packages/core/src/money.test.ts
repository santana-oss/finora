import { describe, expect, it } from "vitest";
import {
  addMinorAmounts,
  assertNonNegativeMinorAmount,
  assertPositiveMinorAmount,
  assertSafeMinorAmount,
  formatRubles
} from "./money";

describe("money in kopecks", () => {
  it("accepts safe integer amounts", () => {
    expect(() => assertSafeMinorAmount(12345)).not.toThrow();
    expect(() => assertPositiveMinorAmount(1)).not.toThrow();
    expect(() => assertNonNegativeMinorAmount(0)).not.toThrow();
  });

  it("rejects fractional and unsafe values", () => {
    expect(() => assertSafeMinorAmount(1.5)).toThrow(RangeError);
    expect(() => assertSafeMinorAmount(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });

  it("rejects zero or negative positive-only amounts", () => {
    expect(() => assertPositiveMinorAmount(0)).toThrow(RangeError);
    expect(() => assertPositiveMinorAmount(-1)).toThrow(RangeError);
  });

  it("supports negative account balances but not negative non-negative amounts", () => {
    expect(() => assertSafeMinorAmount(-500)).not.toThrow();
    expect(() => assertNonNegativeMinorAmount(-1)).toThrow(RangeError);
  });

  it("adds amounts without leaving the safe integer range", () => {
    expect(addMinorAmounts(100, -25)).toBe(75);
    expect(() => addMinorAmounts(Number.MAX_SAFE_INTEGER, 1)).toThrow(RangeError);
  });

  it("formats kopecks as Russian rubles for display", () => {
    expect(formatRubles(12345, "ru-RU")).toContain("123,45");
  });
});
