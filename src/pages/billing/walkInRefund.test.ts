import { describe, expect, it } from "vitest";
import { isWalkInBill, planWalkInRefund } from "./walkInRefund";

const cash = { mode: "CASH", bank_id: null, remaining: 60 };
const bank = { mode: "BANK", bank_id: 7, bank_name: "HDFC", remaining: 140 };

describe("walk-in refund preview", () => {
  it("pays back in the way the bill was paid, up to each payment", () => {
    expect(planWalkInRefund([cash, bank], 100)).toEqual({
      splits: [{ label: "CASH", amount: 60 }, { label: "HDFC", amount: 40 }], short: 0,
    });
    expect(planWalkInRefund([cash], 26.25).splits).toEqual([{ label: "CASH", amount: 26.25 }]);
  });

  it("reports what the bill's money does not cover", () => {
    expect(planWalkInRefund([cash], 100)).toEqual({ splits: [{ label: "CASH", amount: 60 }], short: 40 });
    expect(planWalkInRefund([], 5)).toEqual({ splits: [], short: 5 });
  });

  it("only a loaded bill without a customer account is a walk-in bill", () => {
    expect(isWalkInBill({ source_type: "invoice", source_id: 3, walk_in: true })).toBe(true);
    expect(isWalkInBill({ source_type: "invoice", source_id: 3, walk_in: false })).toBe(false);
    expect(isWalkInBill({ walk_in: true })).toBe(false);
  });
});
