import { describe, expect, it } from "vitest";
import { relabelBankPayments } from "./restaurantBillPrint";

describe("relabelBankPayments", () => {
  const names = { 5: "GPay", 6: "PhonePe" };
  it("a bank payment prints as the Payment Mode of its bank", () => {
    expect(relabelBankPayments([{ mode: "BANK", amount: 10 }], 5, names)?.[0].mode).toBe("GPay");
  });
  it("each split leg uses its own bank; cash stays cash", () => {
    const out = relabelBankPayments([{ mode: "CASH", amount: 100 }, { mode: "BANK", amount: 151, bank_id: 6 }], 5, names)!;
    expect(out.map((p) => p.mode)).toEqual(["CASH", "PhonePe"]);
  });
  it("unknown bank or no names keeps BANK", () => {
    expect(relabelBankPayments([{ mode: "BANK", amount: 1 }], 9, names)?.[0].mode).toBe("BANK");
    expect(relabelBankPayments([{ mode: "BANK", amount: 1 }], 5, undefined)?.[0].mode).toBe("BANK");
  });
});
