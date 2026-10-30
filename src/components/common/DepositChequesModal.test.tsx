// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import DepositChequesModal, { type DepositChequeItem } from "./DepositChequesModal";

describe("DepositChequesModal", () => {
  afterEach(() => {
    cleanup();
  });

  const mockCheques: DepositChequeItem[] = [
    {
      id: "receipt-101",
      rawId: 101,
      chequeNo: "CHQ-001",
      chequeDate: "2026-10-15",
      partyName: "Customer ABC",
      bankName: "HDFC Bank",
      bankId: 1,
      amount: 1500,
      currency: "INR",
    },
    {
      id: "receipt-102",
      rawId: 102,
      chequeNo: "CHQ-002",
      chequeDate: "2026-10-20",
      partyName: "Customer XYZ",
      bankName: "HDFC Bank",
      bankId: 1,
      amount: 2500,
      currency: "INR",
    },
  ];

  it("renders modal with summary and included cheques", () => {
    render(
      <DepositChequesModal
        open={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        cheques={mockCheques}
      />
    );

    expect(screen.getByText("Create Bank Deposit Slip")).toBeDefined();
    expect(screen.getByText("HDFC Bank")).toBeDefined();
    expect(screen.getByText(/4,000/)).toBeDefined();
    expect(screen.getByText("CHQ-001")).toBeDefined();
    expect(screen.getByText("CHQ-002")).toBeDefined();
    expect(screen.getByText("Customer ABC")).toBeDefined();
    expect(screen.getByText("Customer XYZ")).toBeDefined();
  });

  it("calls onConfirm when valid deposit date is submitted", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <DepositChequesModal
        open={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
        cheques={mockCheques}
      />
    );

    const dateInput = screen.getByLabelText(/Deposit Date/i);
    fireEvent.change(dateInput, { target: { value: "2026-10-25" } });

    const remarksInput = screen.getByLabelText(/Deposit Remarks/i);
    fireEvent.change(remarksInput, { target: { value: "Batch deposit #1" } });

    const submitBtn = screen.getByRole("button", { name: /Confirm Deposit/i });
    fireEvent.click(submitBtn);

    expect(onConfirm).toHaveBeenCalledWith("2026-10-25", "Batch deposit #1");
  });

  it("blocks deposit if deposit date is earlier than cheque date", async () => {
    const onConfirm = vi.fn();
    render(
      <DepositChequesModal
        open={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
        cheques={mockCheques}
      />
    );

    // Cheque 2 is dated 2026-10-20; try depositing on 2026-10-18
    const dateInput = screen.getByLabelText(/Deposit Date/i);
    fireEvent.change(dateInput, { target: { value: "2026-10-18" } });

    const submitBtn = screen.getByRole("button", { name: /Confirm Deposit/i });
    fireEvent.click(submitBtn);

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText(/cannot be deposited before its cheque date/i)).toBeDefined();
  });
});
