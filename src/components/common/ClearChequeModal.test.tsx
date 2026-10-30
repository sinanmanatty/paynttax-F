// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import ClearChequeModal, { type ClearChequeModalItem } from "./ClearChequeModal";

describe("ClearChequeModal", () => {
  afterEach(() => {
    cleanup();
  });

  const mockItem: ClearChequeModalItem = {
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
    lifecycleStatus: "Deposited",
    status: "Deposited",
  };

  it("renders read-only cheque details and clearance date input", () => {
    render(
      <ClearChequeModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={mockItem}
      />
    );

    expect(screen.getByText("Clear Cheque")).toBeDefined();
    expect(screen.getByText("CHQ-8899")).toBeDefined();
    expect(screen.getByText("2026-10-15")).toBeDefined();
    expect(screen.getByText("ABC Supplies Ltd")).toBeDefined();
    expect(screen.getByText("HDFC Current A/c")).toBeDefined();
    expect(screen.getByText(/15,450/)).toBeDefined();
    expect(screen.getByLabelText(/Clearance Date/i)).toBeDefined();
  });

  it("calls onConfirm with selected clearance date on form submit", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <ClearChequeModal
        open={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
        item={mockItem}
      />
    );

    const dateInput = screen.getByLabelText(/Clearance Date/i);
    fireEvent.change(dateInput, { target: { value: "2026-10-28" } });

    const submitBtn = screen.getByRole("button", { name: /Confirm Clearance/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith("2026-10-28");
    });
  });

  it("displays error message if provided", () => {
    render(
      <ClearChequeModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={mockItem}
        errorMessage="Clearance date cannot be earlier than cheque deposit date."
      />
    );

    expect(
      screen.getByText("Clearance date cannot be earlier than cheque deposit date.")
    ).toBeDefined();
  });
});
