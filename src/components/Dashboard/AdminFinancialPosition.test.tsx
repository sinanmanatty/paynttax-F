import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminFinancialPosition from "./AdminFinancialPosition";

vi.mock("../../services/creations/bankService", () => ({ getBanks: () => Promise.resolve({ data: [] }) }));
vi.mock("../../services/creations/ledgerService", () => ({
  getAllLedgers: () => Promise.resolve({ success: true, data: [
    { id: 1, account_group: "SUNDRY DEBTORS", customer_id: 3, current_ledger_balance: 120.5 },
    { id: 2, account_group: "SUNDRY DEBTORS", customer_id: 4, current_ledger_balance: -40 },
    { id: 3, account_group: "SUNDRY CREDITORS", supplier_id: 5, current_ledger_balance: -300 },
    { id: 4, account_group: "SUNDRY CREDITORS", supplier_id: 6, current_ledger_balance: 0 },
    { id: 5, account_group: "CASH-IN-HAND", ledger_name: "CASH", current_ledger_balance: 999 },
  ] }),
}));

afterEach(cleanup);

describe("AdminFinancialPosition", () => {
  it("takes what customers owe and what is owed to suppliers from their ledger balances", async () => {
    render(<MemoryRouter><AdminFinancialPosition /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText("1 customer with balance due")).toBeTruthy());
    expect(screen.getByText("120.50")).toBeTruthy();
    expect(screen.getByText("300.00")).toBeTruthy();
    expect(screen.getByText("1 supplier owed")).toBeTruthy();
  });
});
