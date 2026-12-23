// Purchase Adjustment Entry ledger lines (approved by the owner 2026-12-22): with onAdjustmentLinesChange the
// Adjustment Entry box needs a ledger on every line, searches only the ledgers a line may post to, shows the saved
// lines when it opens and reports them. Without it (Sales and other pages) the box behaves as before.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SummaryCard, { type AdjustmentLine } from "./SummaryCard";

const searchLedgers = vi.fn();
vi.mock("../../services/creations/ledgerService", () => ({
  searchLedgers: (...args: unknown[]) => searchLedgers(...args),
}));

afterEach(cleanup);
beforeEach(() => {
  searchLedgers.mockReset();
  searchLedgers.mockResolvedValue({ data: { success: true, data: [{ id: 7, ledger_name: "Traveling Expense" }] } });
});

const noop = () => {};

function renderCard(extra: Partial<Parameters<typeof SummaryCard>[0]> = {}) {
  const onAdjustmentChange = vi.fn();
  render(
    <SummaryCard
      type="purchase"
      subTotal={1000}
      taxAmount={0}
      itemsTotal={1000}
      discountAmount={0}
      onDiscountChange={noop}
      adjustmentAmount={0}
      onAdjustmentChange={onAdjustmentChange}
      onGrandTotalChange={noop}
      {...extra}
    />,
  );
  return { onAdjustmentChange };
}

const openBox = () => fireEvent.click(screen.getByRole("button", { name: /Adjustment Entry/ }));
const amountBox = () => screen.getByPlaceholderText("Amount");
const addEntry = () => fireEvent.click(screen.getByRole("button", { name: "Add Entry" }));

describe("SummaryCard purchase Adjustment Entry ledger lines", () => {
  it("needs a ledger from the list, searches adjustment ledgers only and reports the line", async () => {
    const onAdjustmentLinesChange = vi.fn();
    const { onAdjustmentChange } = renderCard({ adjustmentLines: [], onAdjustmentLinesChange });
    openBox();

    fireEvent.change(amountBox(), { target: { value: "150" } });
    addEntry();
    expect(screen.getByRole("alert").textContent).toBe("Choose a ledger from the list.");
    expect(screen.queryByText(/\(Debit\)/)).toBeNull();

    fireEvent.change(screen.getByPlaceholderText("Search Ledger"), { target: { value: "trav" } });
    fireEvent.click(await screen.findByRole("button", { name: "Traveling Expense" }));
    expect(searchLedgers).toHaveBeenLastCalledWith("trav", "purchase_adjustment");
    addEntry();
    expect(screen.getByText("Traveling Expense (Debit)")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onAdjustmentLinesChange).toHaveBeenCalledWith([
      { ledger_id: 7, ledger_name: "Traveling Expense", side: "DEBIT", amount: 150 },
    ]);
    expect(onAdjustmentChange).toHaveBeenLastCalledWith(150);
  });

  it("refuses an amount that is not above zero", async () => {
    renderCard({ adjustmentLines: [], onAdjustmentLinesChange: vi.fn() });
    openBox();
    fireEvent.change(screen.getByPlaceholderText("Search Ledger"), { target: { value: "trav" } });
    fireEvent.click(await screen.findByRole("button", { name: "Traveling Expense" }));
    fireEvent.change(amountBox(), { target: { value: "-5" } });
    addEntry();
    expect(screen.getByRole("alert").textContent).toBe("Enter an amount greater than zero.");
  });

  it("shows the saved lines when it opens and a removed line is left out", () => {
    const saved: AdjustmentLine[] = [
      { ledger_id: 7, ledger_name: "Traveling Expense", side: "DEBIT", amount: 150 },
      { ledger_id: 9, ledger_name: "Discount Received", side: "CREDIT", amount: 20 },
    ];
    const onAdjustmentLinesChange = vi.fn();
    const { onAdjustmentChange } = renderCard({ adjustmentAmount: 130, adjustmentLines: saved, onAdjustmentLinesChange });
    openBox();
    expect(screen.getByText("Traveling Expense (Debit)")).toBeTruthy();
    expect(screen.getByText("Discount Received (Credit)")).toBeTruthy();
    expect(screen.getByText("Total : 130.00")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove Discount Received" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onAdjustmentLinesChange).toHaveBeenCalledWith([saved[0]]);
    expect(onAdjustmentChange).toHaveBeenLastCalledWith(150);
  });

  it("Cancel keeps the saved lines", () => {
    const saved: AdjustmentLine[] = [{ ledger_id: 7, ledger_name: "Traveling Expense", side: "DEBIT", amount: 150 }];
    const onAdjustmentLinesChange = vi.fn();
    renderCard({ adjustmentAmount: 150, adjustmentLines: saved, onAdjustmentLinesChange });
    openBox();
    fireEvent.click(screen.getByRole("button", { name: "Remove Traveling Expense" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onAdjustmentLinesChange).not.toHaveBeenCalled();
    openBox();
    expect(screen.getByText("Traveling Expense (Debit)")).toBeTruthy();
  });

  it("without the lines callback (Sales) the box works as before", async () => {
    const { onAdjustmentChange } = renderCard({ type: "billing" });
    openBox();
    fireEvent.change(amountBox(), { target: { value: "25" } });
    addEntry();
    expect(screen.getByText("Adjustment Entry (Debit)")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("Search Ledger"), { target: { value: "trav" } });
    await waitFor(() => expect(searchLedgers).toHaveBeenCalledWith("trav", undefined));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onAdjustmentChange).toHaveBeenLastCalledWith(25);
  });
});
