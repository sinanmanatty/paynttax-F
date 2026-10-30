// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import UnclearChequeModal, { type UnclearChequeModalItem } from "./UnclearChequeModal";

describe("UnclearChequeModal", () => {
  afterEach(() => {
    cleanup();
  });

  const mockItem: UnclearChequeModalItem = {
    id: "receipt-101",
    rawId: 101,
    chequeNo: "CHQ-8899",
    chequeDate: "2026-10-15",
    partyName: "ABC Supplies Ltd",
    bankName: "HDFC Current A/c",
    bankId: 1,
    amount: 15450,
    currency: "INR",
    type: "Received",
    lifecycleStatus: "Cleared",
    status: "Cleared",
    clearedDate: "2026-10-28",
  };

  it("renders read-only cheque details and warning message", () => {
    render(
      <UnclearChequeModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={mockItem}
      />
    );

    expect(screen.getByText("Un-clear Cheque")).toBeDefined();
    expect(screen.getByText("CHQ-8899")).toBeDefined();
    expect(screen.getByText("2026-10-15")).toBeDefined();
    expect(screen.getByText("ABC Supplies Ltd")).toBeDefined();
    expect(screen.getByText("HDFC Current A/c")).toBeDefined();
    expect(screen.getByText("2026-10-28")).toBeDefined();
    expect(screen.getByText(/15,450/)).toBeDefined();
    expect(screen.getByText(/Reversal of Cheque Clearance/i)).toBeDefined();
  });

  it("calls onConfirm when confirm button is clicked", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <UnclearChequeModal
        open={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
        item={mockItem}
      />
    );

    const submitBtn = screen.getByRole("button", { name: /Confirm Un-clear/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalled();
    });
  });

  it("displays error message if provided", () => {
    render(
      <UnclearChequeModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={mockItem}
        errorMessage="Cannot un-clear: clearance voucher has been reconciled."
      />
    );

    expect(
      screen.getByText("Cannot un-clear: clearance voucher has been reconciled.")
    ).toBeDefined();
  });
});
