// D-02 (2026-11-30): the Sales Invoice reads the customer's credit limit from the same GET /customer/{id}
// response that carries the current ledger balance. Blank, null or 0 means "no limit set".
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const getCustomerById = vi.fn();
vi.mock("../../services/creations/customerService", () => ({
  getAllCustomers: vi.fn(() => Promise.resolve({ data: [] })),
  getCustomerById: (id: number) => getCustomerById(id),
}));

import { useCustomerLedgerBalance } from "./useCustomers";

const load = async (data: Record<string, unknown>) => {
  getCustomerById.mockResolvedValueOnce({ data });
  const { result } = renderHook(() => useCustomerLedgerBalance(7));
  await waitFor(() => expect(result.current.balance.status).not.toBe("loading"));
  return result.current.balance;
};

describe("useCustomerLedgerBalance credit limit", () => {
  beforeEach(() => getCustomerById.mockReset());

  it("loads the saved credit limit with the outstanding balance", async () => {
    expect(await load({ current_ledger_balance: 800, credit_limit: 1000 }))
      .toEqual({ customerId: 7, status: "ready", amount: 800, creditLimit: 1000 });
    expect(getCustomerById).toHaveBeenCalledWith(7);
  });

  it("parses a numeric string limit", async () => {
    expect((await load({ current_ledger_balance: 0, credit_limit: "2500.50" })).creditLimit).toBe(2500.5);
  });

  it.each([[0], [null], [undefined], [""], ["abc"], [-10]])("treats %j as no credit limit", async (limit) => {
    const balance = await load({ current_ledger_balance: 120, credit_limit: limit });
    expect(balance.status).toBe("ready");
    expect(balance.amount).toBe(120);
    expect(balance.creditLimit).toBeUndefined();
  });

  it("keeps the limit when the balance itself is unavailable", async () => {
    expect(await load({ current_ledger_balance: null, credit_limit: 1000 }))
      .toEqual({ customerId: 7, status: "error", creditLimit: 1000 });
  });
});
