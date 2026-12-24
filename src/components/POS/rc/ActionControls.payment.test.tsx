// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../../../store/authStore", () => ({ useAuthStore: (sel: (s: { staffRole: string | null }) => unknown) => sel({ staffRole: null }) }));

import ActionControls from "./ActionControls";

const props = (over: Record<string, unknown> = {}) => ({
  activeRole: "RESTAURANT", canSendToKot: true, canSettleBill: true, sending: false, settling: false,
  paymentMode: "CASH", onPaymentModeChange: () => {}, banks: [{ id: 1, name: "SBI" }], bankId: 1, onBankChange: () => {},
  splitMode: false, splitAmounts: { CASH: "", BANK: "", CREDIT: "" }, onEditSplit: () => {}, total: 10,
  onSendToKot: () => {}, onSendToKotAndPrint: () => {}, onSettleBill: () => {}, onSettleBillAndPrint: () => {},
  onHold: () => {}, onDiscard: () => {},
  ...over,
}) as unknown as React.ComponentProps<typeof ActionControls>;

afterEach(cleanup);

describe("ActionControls payment row", () => {
  it("shows Cash, each Payment Mode and Due, with no bank dropdown and no dead buttons", () => {
    const onPayModeSelect = vi.fn();
    render(<ActionControls {...props({
      paymentMode: "BANK", payModeId: 2, onPayModeSelect, onToggleSplit: () => {},
      payModes: [{ id: 1, name: "Card", bank_id: 3 }, { id: 2, name: "GPay", bank_id: 2 }],
    })} />);
    for (const name of ["Cash", "Card", "GPay", "Due", "Split"]) expect(screen.getByRole("radio", { name })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Other" })).toBeNull();
    expect(screen.queryByRole("button", { name: "EBill" })).toBeNull();
    expect(screen.queryByText("Default bank")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Card" }));
    expect(onPayModeSelect).toHaveBeenCalledWith(1);
  });

  it("falls back to Cash, Bank and Due when no Payment Modes are set up", () => {
    const onPaymentModeChange = vi.fn();
    render(<ActionControls {...props({ onPaymentModeChange, payModes: [], onToggleSplit: () => {} })} />);
    fireEvent.click(screen.getByRole("radio", { name: "Bank" }));
    expect(onPaymentModeChange).toHaveBeenCalledWith("BANK");
  });

  it("marks only the bank that is really sent, and none while no bank is picked", () => {
    const banks = [{ id: 1, name: "SBI" }, { id: 2, name: "HDFC" }];
    const onBankChange = vi.fn();
    const { rerender } = render(<ActionControls {...props({ paymentMode: "BANK", payModes: [], banks, bankId: null, onBankChange })} />);
    const checked = () => ["SBI", "HDFC"].filter((name) => screen.getByRole("radio", { name }).getAttribute("aria-checked") === "true");
    expect(checked()).toEqual([]);
    fireEvent.click(screen.getByRole("radio", { name: "HDFC" }));
    expect(onBankChange).toHaveBeenCalledWith(2);
    rerender(<ActionControls {...props({ paymentMode: "BANK", payModes: [], banks, bankId: 2, onBankChange })} />);
    expect(checked()).toEqual(["HDFC"]);
  });
});

describe("ActionControls kitchen and more menus", () => {
  it("KOT and KOT & Print are separate buttons in one row, with Save, Save & Print and Hold", () => {
    const onSendToKot = vi.fn();
    const onSendToKotAndPrint = vi.fn();
    render(<ActionControls {...props({ onSendToKot, onSendToKotAndPrint })} />);
    for (const name of ["Save", "Save & Print", "KOT", "KOT & Print", "Hold"]) expect(screen.getByRole("button", { name })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "KOT" }));
    expect(onSendToKot).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "KOT & Print" }));
    expect(onSendToKotAndPrint).toHaveBeenCalledOnce();
  });

  it("Clear is a visible button; Cancel KOT sits in the menu only while a KOT is active", () => {
    const onDiscard = vi.fn();
    const { rerender } = render(<ActionControls {...props({ onDiscard })} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onDiscard).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
    const onCancelKot = vi.fn();
    rerender(<ActionControls {...props({ onDiscard, canCancelKot: true, onCancelKot })} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel KOT" }));
    expect(onCancelKot).toHaveBeenCalledOnce();
  });
});

describe("ActionControls KOT blocked reason", () => {
  it("keeps the reason in the KOT button tooltip, with no warning text in the panel", () => {
    render(<ActionControls {...props({ canSendToKot: false, kotBlockedReason: "Pick a table to send to the kitchen" })} />);
    expect(screen.queryByTestId("kot-blocked-reason")).toBeNull();
    const kot = screen.getByRole("button", { name: "KOT" }) as HTMLButtonElement;
    expect(kot.disabled).toBe(true);
    expect(kot.title).toContain("Pick a table");
  });
  it("names the bank parts of a split in the chip", () => {
    render(<ActionControls {...props({
      splitMode: true, splitAmounts: { CASH: "40", BANK: "60", CREDIT: "" }, total: 100,
      payModes: [{ id: 1, name: "GPay", bank_id: 2 }], splitBankLegs: [{ payModeId: 1, amount: 60 }],
    })} />);
    expect(screen.getByText(/Cash .*40.* \+ GPay .*60/)).toBeDefined();
  });
});

describe("ActionControls footer", () => {
  it("shows the total in the dark footer", () => {
    render(<ActionControls {...props({ total: 450 })} />);
    expect(screen.getByTestId("footer-total").textContent).toContain("450");
  });
  it("Split radio starts split; picking Cash in split mode clears split first", () => {
    const onToggleSplit = vi.fn();
    const onPaymentModeChange = vi.fn();
    const { rerender } = render(<ActionControls {...props({ onToggleSplit, onPaymentModeChange })} />);
    fireEvent.click(screen.getByRole("radio", { name: "Split" }));
    expect(onToggleSplit).toHaveBeenCalledOnce();
    rerender(<ActionControls {...props({ onToggleSplit, onPaymentModeChange, splitMode: true })} />);
    expect((screen.getByRole("radio", { name: "Split" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Cash" }));
    expect(onToggleSplit).toHaveBeenCalledTimes(2);
    expect(onPaymentModeChange).toHaveBeenCalledWith("CASH");
  });
});
