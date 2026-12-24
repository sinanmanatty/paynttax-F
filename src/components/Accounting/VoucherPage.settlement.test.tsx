// Manual Receipt / Payment Voucher settlement contract (2026-10-06).
//
// A manual voucher posts exactly the rows sent. These tests assert the
// ACTUAL lines sent to POST /accounting/vouchers (ledger + side + amount),
// not only payment_mode / bank_id metadata.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAllLedgers: vi.fn(),
  getPaymentModeLedgers: vi.fn(),
  createLedger: vi.fn(),
  getBanks: vi.fn(),
  updateBank: vi.fn(),
  createAccountingVoucher: vi.fn(),
  toastError: vi.fn(),
  locationState: { current: null as unknown },
}));

vi.mock("react-router-dom", () => ({
  useLocation: () => ({ state: mocks.locationState.current }),
  useNavigate: () => vi.fn(),
}));
vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), { error: mocks.toastError, success: vi.fn() }),
}));
vi.mock("../layout/Layout", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("../common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../common/RightDrawer", () => ({ default: () => null }));
vi.mock("../common/DeleteConfirmPopup", () => ({ default: () => null }));
vi.mock("./AccountingVoucherHistory", () => ({ default: () => null }));
vi.mock("../creation/LedgerForm", () => ({ default: () => null }));
vi.mock("./MoreVoucherInfoDrawer", () => ({ default: () => null }));
vi.mock("../Billing/ActionFooter", () => ({
  default: ({ onPrimary }: any) => <button onClick={onPrimary}>SAVE</button>,
}));
vi.mock("../Billing/sharedMoreInfo", () => ({
  getSharedMoreInfo: () => ({ employee_id: "" }),
  updateSharedMoreInfo: vi.fn(),
}));
vi.mock("../../store/authStore", () => ({
  useAuthStore: (selector: any) => selector({ user: "tester", userId: 1 }),
}));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../utils/printCompanyProfile", () => ({
  createBasePrintSnapshot: vi.fn(async () => ({})),
  getTenantCurrency: vi.fn(async () => "INR"),
}));
vi.mock("../../services/creations/employeeService", () => ({ getEmployees: vi.fn(async () => ({ data: [] })) }));
vi.mock("../../services/creations/ledgerService", () => ({
  getAllLedgers: mocks.getAllLedgers,
  getPaymentModeLedgers: mocks.getPaymentModeLedgers,
  createLedger: mocks.createLedger,
}));
vi.mock("../../services/creations/bankService", () => ({ getBanks: mocks.getBanks, updateBank: mocks.updateBank }));
vi.mock("../../services/accounting/voucherService", () => ({
  createAccountingVoucher: mocks.createAccountingVoucher,
  getNextAccountingVoucherNo: vi.fn().mockResolvedValue({ data: { data: { voucher_no: "V-123" } } }),
}));
vi.mock("./VoucherControls", () => ({
  PaymentModeSelect: ({ value, onChange, modes, getOptionAction }: any) => (
    <div>
      <select data-testid="payment-mode" value={value} onChange={(e) => onChange(e.target.value)}>
        {(modes || []).map((mode: string) => (
          <option key={mode} value={mode}>
            {mode}
          </option>
        ))}
      </select>
      {(modes || []).map((mode: string) => (
        <span key={mode} data-testid={`mode-action-${mode}`}>
          {getOptionAction?.(mode, () => undefined)}
        </span>
      ))}
    </div>
  ),
  LedgerSelect: ({ value, ledgers, onChange }: any) => (
    <select
      data-testid="ledger-select"
      value={value}
      onChange={(e) => {
        const ledger = ledgers.find((item: any) => item.ledger_name === e.target.value);
        if (ledger) onChange(ledger);
      }}
    >
      <option value={value}>{value}</option>
      {ledgers.map((ledger: any) => (
        <option key={ledger.id} value={ledger.ledger_name}>
          {ledger.ledger_name}
        </option>
      ))}
    </select>
  ),
  ExchangeRateAction: () => null,
  VoucherNarrationModal: () => null,
}));

import ReceiptPage from "../../pages/accounting/ReceiptPage";
import PaymentPage from "../../pages/accounting/PaymentPage";

const PICKER_LEDGERS = [
  { id: 1, ledger_name: "CASH", ledger_code: "CASH", admin_id: null, is_system: true, status: "Active" },
  { id: 10, ledger_name: "Cust X", admin_id: 7, status: "Active" },
  { id: 11, ledger_name: "Supp Y", admin_id: 7, status: "Active" },
  { id: 20, ledger_name: "UPI", admin_id: 7, list_in_payment_mode: true, status: "Active" },
  { id: 21, ledger_name: "CARD", admin_id: 7, list_in_payment_mode: true, status: "Active" },
  { id: 22, ledger_name: "PayTM", admin_id: 7, list_in_payment_mode: true, status: "Active" },
];
const BANK_LEDGERS = [
  { id: 30, ledger_name: "HDFC", admin_id: 7, list_in_payment_mode: true, bank_id: 300, status: "Active" },
  { id: 31, ledger_name: "ICICI", admin_id: 7, list_in_payment_mode: true, bank_id: 301, status: "Active" },
];
const ICICI = { id: 301, name: "ICICI", is_primary: true, payment_eligible: true };
const HDFC = { id: 300, name: "HDFC", is_primary: false, payment_eligible: true };

type Kind = "receipt" | "payment";
const PARTY = { receipt: { name: "Cust X", id: 10 }, payment: { name: "Supp Y", id: 11 } };

function setup(kind: Kind, { prefill = true, banks = [ICICI, HDFC] }: { prefill?: boolean; banks?: any[] } = {}) {
  mocks.locationState.current = prefill
    ? { source: "ledger-fund", selectedLedger: { ledgerName: PARTY[kind].name, amount: 100 } }
    : null;
  mocks.getBanks.mockResolvedValue({ data: { data: banks } });
  const Page = kind === "receipt" ? ReceiptPage : PaymentPage;
  return render(<Page />);
}

const ledgerValues = () =>
  screen.getAllByTestId("ledger-select").map((el) => (el as HTMLSelectElement).value);

async function ready(kind: Kind, prefill = true) {
  await waitFor(() =>
    expect(within(screen.getByTestId("payment-mode")).queryByRole("option", { name: "PayTM" })).not.toBeNull(),
  );
  await waitFor(() => expect(mocks.getBanks).toHaveBeenCalled());
  if (prefill) await waitFor(() => expect(ledgerValues()[0]).toBe(PARTY[kind].name));
}

const setMode = (mode: string) =>
  fireEvent.change(screen.getByTestId("payment-mode"), { target: { value: mode } });

async function save() {
  fireEvent.click(screen.getByText("SAVE"));
}

async function savedPayload() {
  await save();
  await waitFor(() => expect(mocks.createAccountingVoucher).toHaveBeenCalledTimes(1));
  return mocks.createAccountingVoucher.mock.calls[0][0];
}

const lines = (payload: any) =>
  payload.lines.map((l: any) => [l.ledger_id, l.entry_type, l.debit_amount, l.credit_amount]);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAllLedgers.mockImplementation(async (includeBank?: boolean) => ({
    data: { data: includeBank ? [...PICKER_LEDGERS, ...BANK_LEDGERS] : PICKER_LEDGERS },
  }));
  mocks.getPaymentModeLedgers.mockResolvedValue(["UPI", "CARD", "PayTM"]);
  mocks.createAccountingVoucher.mockResolvedValue({ data: { data: { voucher_no: "V-1" } } });
});

afterEach(() => cleanup());

// ─── direction tables (prefilled Ledger Fund voucher, ₹100) ─────────────────

const CASES: Array<[string, number, number | null]> = [
  // mode, settlement ledger, bank_id
  ["CASH", 1, null],
  ["BANK", 31, 301],
  ["CHEQUE", 31, 301],
  ["UPI", 20, null],
  ["CARD", 21, null],
  ["PayTM", 22, null],
];

describe("Receipt Voucher: Dr settlement / Cr customer", () => {
  it.each(CASES)("%s -> Dr ledger %s, bank_id %s", async (mode, ledgerId, bankId) => {
    setup("receipt");
    await ready("receipt");
    setMode(mode);
    const payload = await savedPayload();
    expect(lines(payload)).toEqual([
      [10, "Credit", 0, 100],
      [ledgerId, "Debit", 100, 0],
    ]);
    expect(payload.payment_mode).toBe(mode);
    expect(payload.bank_id).toBe(bankId);
    expect(payload.voucher_type).toBe("receipt");
  });
});

describe("Payment Voucher: Dr supplier / Cr settlement", () => {
  it.each(CASES)("%s -> Cr ledger %s, bank_id %s", async (mode, ledgerId, bankId) => {
    setup("payment");
    await ready("payment");
    setMode(mode);
    const payload = await savedPayload();
    expect(lines(payload)).toEqual([
      [11, "Debit", 100, 0],
      [ledgerId, "Credit", 0, 100],
    ]);
    expect(payload.bank_id).toBe(bankId);
    expect(payload.voucher_type).toBe("payment");
  });
});

// ─── bank choice ────────────────────────────────────────────────────────────

describe("BANK / CHEQUE bank choice", () => {
  it("bank picker only for BANK and CHEQUE", async () => {
    setup("receipt");
    await ready("receipt");
    for (const mode of ["BANK", "CHEQUE"]) {
      expect(within(screen.getByTestId(`mode-action-${mode}`)).queryByLabelText("Choose bank for this voucher")).not.toBeNull();
    }
    for (const mode of ["CASH", "UPI", "CARD", "PayTM"]) {
      expect(screen.getByTestId(`mode-action-${mode}`).textContent).toBe("");
    }
    setMode("UPI");
    expect(screen.queryByTestId("voucher-settlement-bank")).toBeNull();
  });

  it("per-voucher pick HDFC drives row + bank_id; company primary is not touched", async () => {
    setup("receipt");
    await ready("receipt");
    setMode("CHEQUE");
    await waitFor(() => expect(ledgerValues()[1]).toBe("ICICI"));
    fireEvent.click(within(screen.getByTestId("voucher-settlement-bank")).getByText("Change"));
    const useButtons = await screen.findAllByText("Use for this voucher");
    expect(useButtons).toHaveLength(1); // ICICI shows "Selected"
    fireEvent.click(useButtons[0]);
    await waitFor(() => expect(ledgerValues()[1]).toBe("HDFC"));
    const payload = await savedPayload();
    expect(lines(payload)).toEqual([
      [10, "Credit", 0, 100],
      [30, "Debit", 100, 0],
    ]);
    expect(payload.bank_id).toBe(300);
    expect(mocks.updateBank).not.toHaveBeenCalled();
  });

  it("switching BANK -> UPI drops bank metadata; UPI -> BANK returns to the bank ledger", async () => {
    setup("payment");
    await ready("payment");
    setMode("BANK");
    await waitFor(() => expect(ledgerValues()[1]).toBe("ICICI"));
    setMode("UPI");
    await waitFor(() => expect(ledgerValues()[1]).toBe("UPI"));
    setMode("BANK");
    await waitFor(() => expect(ledgerValues()[1]).toBe("ICICI"));
    setMode("UPI");
    const payload = await savedPayload();
    expect(lines(payload)).toEqual([
      [11, "Debit", 100, 0],
      [20, "Credit", 0, 100],
    ]);
    expect(payload.bank_id).toBeNull();
  });

  it("BANK and CHEQUE are not offered when no bank of the company may take payments", async () => {
    setup("receipt", { banks: [{ ...HDFC, payment_eligible: false }] });
    await ready("receipt");
    const offered = () => within(screen.getByTestId("payment-mode")).getAllByRole("option").map((o) => o.textContent);
    await waitFor(() => expect(offered()).not.toContain("CHEQUE"));
    expect(offered()).not.toContain("BANK");
    expect(offered()).toContain("CASH");
  });

  it("CHEQUE with no bank at all is blocked visibly and never sent as CASH", async () => {
    setup("receipt", { banks: [] });
    await ready("receipt");
    setMode("CHEQUE");
    await waitFor(() => expect(ledgerValues()[1]).toBe(""));
    expect(screen.getByTestId("voucher-settlement-bank").textContent).toMatch(/Select an eligible bank/);
    await save();
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastError.mock.calls[0][0]).toMatch(/Select an eligible bank for CHEQUE/);
    expect(mocks.createAccountingVoucher).not.toHaveBeenCalled();
  });
});

// ─── user-edit safety ───────────────────────────────────────────────────────

describe("user-edited rows are never rewritten", () => {
  it("a manually chosen settlement ledger survives mode changes", async () => {
    setup("receipt");
    await ready("receipt");
    await waitFor(() => expect(ledgerValues()[1]).toBe("CASH"));
    fireEvent.change(screen.getAllByTestId("ledger-select")[1], { target: { value: "CARD" } });
    setMode("UPI");
    setMode("BANK");
    await waitFor(() => expect(screen.getByTestId("voucher-settlement-bank")).toBeTruthy());
    expect(ledgerValues()).toEqual(["Cust X", "CARD"]);
    const payload = await savedPayload();
    expect(lines(payload)).toEqual([
      [10, "Credit", 0, 100],
      [21, "Debit", 100, 0],
    ]);
  });

  it("the party row is never touched by mode changes", async () => {
    setup("payment");
    await ready("payment");
    setMode("CARD");
    await waitFor(() => expect(ledgerValues()).toEqual(["Supp Y", "CARD"]));
  });

  it("blank voucher stays fully manual: no generated row, mode only drives metadata", async () => {
    setup("receipt", { prefill: false });
    await ready("receipt", false);
    setMode("UPI");
    setMode("CHEQUE");
    expect(ledgerValues()).toEqual([""]);
    fireEvent.change(screen.getAllByTestId("ledger-select")[0], { target: { value: "Cust X" } });
    const amounts = () => Array.from(document.querySelectorAll('input[type="number"]')) as HTMLInputElement[];
    fireEvent.change(amounts()[1], { target: { value: "50" } });
    fireEvent.click(screen.getByText("Add Row"));
    fireEvent.change(screen.getAllByTestId("ledger-select")[1], { target: { value: "CASH" } });
    fireEvent.change(amounts()[2], { target: { value: "50" } });
    const payload = await savedPayload();
    expect(lines(payload)).toEqual([
      [10, "Credit", 0, 50],
      [1, "Debit", 50, 0],
    ]);
    expect(payload.bank_id).toBe(301); // CHEQUE metadata = default (primary) bank
  });
});

describe("balance still enforced", () => {
  it("debit != credit is refused", async () => {
    setup("receipt");
    await ready("receipt");
    setMode("UPI");
    await waitFor(() => expect(ledgerValues()[1]).toBe("UPI"));
    const amounts = Array.from(document.querySelectorAll('input[type="number"]')) as HTMLInputElement[];
    fireEvent.change(amounts[2], { target: { value: "90" } }); // settlement debit
    await save();
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastError.mock.calls[0][0]).toMatch(/must equal Credit total/);
    expect(mocks.createAccountingVoucher).not.toHaveBeenCalled();
  });
});
