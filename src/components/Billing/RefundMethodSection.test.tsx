import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RefundMethodSection from "./RefundMethodSection";

vi.mock("../../services/creations/bankService", () => ({
  getBanks: vi.fn(async () => ({ data: { data: [
    { id: 2, name: "Test Supermarket Bank", is_primary: true, payment_eligible: true },
    { id: 5, name: "Second Bank", payment_eligible: true },
    { id: 9, name: "Not listed", payment_eligible: false },
  ] } })),
}));

afterEach(cleanup);
const base = { total: 100, method: "CASH", onMethodChange: vi.fn(), legs: [], onLegsChange: vi.fn(), bankId: null, onBankIdChange: vi.fn() };

describe("RefundMethodSection", () => {
  it("walk-in has no account credit option", () => {
    render(<RefundMethodSection {...base} hasCustomer={false} />);
    const opts = Array.from(screen.getByLabelText("Refund Method").querySelectorAll("option")).map((o) => o.value);
    expect(opts).toEqual(["CASH", "BANK", "MULTIPLE"]);
  });
  it("a walk-in bill with known payments can be paid back the same way, but not as a split leg", () => {
    render(<RefundMethodSection {...base} hasCustomer={false} canPayBackOriginal method="MULTIPLE"
      legs={[{ id: 1, mode: "CASH", amount: 50 }, { id: 2, mode: "BANK", amount: 50 }]} />);
    const values = (label: string) => Array.from(screen.getByLabelText(label).querySelectorAll("option")).map((o) => o.value);
    expect(values("Refund Method")).toEqual(["ORIGINAL", "CASH", "BANK", "MULTIPLE"]);
    expect(values("Split 1 method")).toEqual(["CASH", "BANK"]);
  });
  it("registered customer gets account credit", () => {
    render(<RefundMethodSection {...base} hasCustomer />);
    const opts = Array.from(screen.getByLabelText("Refund Method").querySelectorAll("option")).map((o) => o.value);
    expect(opts[0]).toBe("CREDIT_NOTE");
  });
  it("bank refund lists only eligible banks and reports the choice", async () => {
    const onBankIdChange = vi.fn();
    render(<RefundMethodSection {...base} method="BANK" hasCustomer={false} onBankIdChange={onBankIdChange} />);
    const sel = await screen.findByLabelText("Refund bank");
    await waitFor(() => expect(sel.querySelectorAll("option").length).toBe(3));
    fireEvent.change(sel, { target: { value: "5" } });
    expect(onBankIdChange).toHaveBeenCalledWith(5);
  });
  it("choosing split creates two legs that add up to the total", () => {
    const onLegsChange = vi.fn();
    render(<RefundMethodSection {...base} hasCustomer onLegsChange={onLegsChange} />);
    fireEvent.change(screen.getByLabelText("Refund Method"), { target: { value: "MULTIPLE" } });
    const legs = onLegsChange.mock.calls[0][0];
    expect(legs).toHaveLength(2);
    expect(legs[0].amount + legs[1].amount).toBeCloseTo(100, 2);
  });
  it("shows what is still to allocate", () => {
    render(<RefundMethodSection {...base} hasCustomer method="MULTIPLE" legs={[{ id: 1, mode: "CASH", amount: 30 }, { id: 2, mode: "BANK", amount: 20 }]} />);
    expect(screen.getByText("Remaining to allocate: 50.00")).toBeTruthy();
  });
  it("split matching the total says so", () => {
    render(<RefundMethodSection {...base} hasCustomer method="MULTIPLE" legs={[{ id: 1, mode: "CASH", amount: 60 }, { id: 2, mode: "BANK", amount: 40 }]} />);
    expect(screen.getByText("Split matches refund total")).toBeTruthy();
  });
  it("add split gives the remainder to a new cash leg; remove only with 3+ legs", () => {
    const onLegsChange = vi.fn();
    const two = [{ id: 1, mode: "CASH", amount: 30 }, { id: 2, mode: "BANK", amount: 20 }];
    const { unmount } = render(<RefundMethodSection {...base} hasCustomer method="MULTIPLE" legs={two} onLegsChange={onLegsChange} />);
    expect(screen.queryByLabelText("Remove split 1")).toBeNull();
    fireEvent.click(screen.getByText("+ Add split"));
    expect(onLegsChange.mock.calls[0][0][2]).toMatchObject({ id: 3, mode: "CASH", amount: 50 });
    unmount();
    const three = [...two, { id: 3, mode: "CASH", amount: 50 }];
    render(<RefundMethodSection {...base} hasCustomer method="MULTIPLE" legs={three} onLegsChange={onLegsChange} />);
    fireEvent.click(screen.getByLabelText("Remove split 3"));
    expect(onLegsChange.mock.lastCall![0]).toHaveLength(2);
  });
  it("bank split leg has its own bank picker and amount edits are rounded", async () => {
    const onLegsChange = vi.fn();
    render(<RefundMethodSection {...base} hasCustomer method="MULTIPLE" onLegsChange={onLegsChange}
      legs={[{ id: 1, mode: "BANK", amount: 60, bank_id: null }, { id: 2, mode: "CASH", amount: 40 }]} />);
    const bank = await screen.findByLabelText("Split 1 bank");
    fireEvent.change(bank, { target: { value: "5" } });
    expect(onLegsChange.mock.lastCall![0][0]).toMatchObject({ bank_id: 5 });
    expect(screen.queryByLabelText("Split 2 bank")).toBeNull();
    fireEvent.change(screen.getByLabelText("Split 2 amount"), { target: { value: "12.3456" } });
    expect(onLegsChange.mock.lastCall![0][1].amount).toBe(12.35);
  });
  it("walk-in split legs offer no customer credit", () => {
    render(<RefundMethodSection {...base} hasCustomer={false} method="MULTIPLE" legs={[{ id: 1, mode: "CASH", amount: 50 }, { id: 2, mode: "BANK", amount: 50 }]} />);
    const opts = Array.from(screen.getByLabelText("Split 1 method").querySelectorAll("option")).map((o) => (o as HTMLOptionElement).value);
    expect(opts).not.toContain("CREDIT_NOTE");
  });
});
