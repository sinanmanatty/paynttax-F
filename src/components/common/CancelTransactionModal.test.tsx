import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import CancelTransactionModal from "./CancelTransactionModal";

describe("CancelTransactionModal", () => {
  afterEach(() => {
    cleanup();
  });

  const defaultItem = {
    voucherNo: "RCP-0001",
    partyName: "ABC Corp",
    amount: 1500,
    chequeNo: "CHQ-12345",
    chequeDate: "2026-11-15",
    currency: "USD",
    sourceType: "Customer Receipt",
    isReconciled: false,
  };

  it("renders transaction details when open", () => {
    render(
      <CancelTransactionModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={defaultItem}
      />
    );

    expect(screen.getByText("Cancel Transaction")).toBeDefined();
    expect(screen.getByText("RCP-0001")).toBeDefined();
    expect(screen.getByText("ABC Corp")).toBeDefined();
    expect(screen.getByText("CHQ-12345 (2026-11-15)")).toBeDefined();
    expect(screen.getByText(/1,500.00 USD/)).toBeDefined();
    expect(screen.getByText("Customer Receipt")).toBeDefined();
  });

  it("does not render when open is false", () => {
    const { container } = render(
      <CancelTransactionModal
        open={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={defaultItem}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("shows reconciled warning when isReconciled is true", () => {
    render(
      <CancelTransactionModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={{ ...defaultItem, isReconciled: true }}
      />
    );

    expect(screen.getByText("Reconciled Bank Transaction")).toBeDefined();
    expect(
      screen.getByText(/Bank reconciliation must be un-reconciled/)
    ).toBeDefined();
  });

  it("disables confirm button when reason is empty", () => {
    render(
      <CancelTransactionModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={defaultItem}
      />
    );

    const confirmBtn = screen.getByRole("button", { name: /Confirm Cancellation/i });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("enables confirm button and calls onConfirm with trimmed reason", async () => {
    const onConfirmMock = vi.fn().mockResolvedValue(undefined);
    render(
      <CancelTransactionModal
        open={true}
        onClose={vi.fn()}
        onConfirm={onConfirmMock}
        item={defaultItem}
      />
    );

    const textarea = screen.getByPlaceholderText(
      /Please describe the reason for cancelling/i
    );
    fireEvent.change(textarea, { target: { value: "  Cheque damaged by customer  " } });

    const confirmBtn = screen.getByRole("button", { name: /Confirm Cancellation/i });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(onConfirmMock).toHaveBeenCalledWith("Cheque damaged by customer");
    });
  });

  it("displays error message when provided", () => {
    render(
      <CancelTransactionModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        item={defaultItem}
        errorMessage="This receipt has reconciled bank entries."
      />
    );

    expect(screen.getByText("Cancellation Refused")).toBeDefined();
    expect(screen.getByText("This receipt has reconciled bank entries.")).toBeDefined();
  });
});
