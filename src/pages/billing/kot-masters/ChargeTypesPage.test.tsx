// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const svc = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), search: vi.fn() }));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("./ChargesActivation", () => ({ default: () => null }));
vi.mock("../../../store/authStore", () => ({ useAuthStore: (pick: (s: { role: string }) => unknown) => pick({ role: "admin" }) }));
vi.mock("../../../services/creations/taxService", () => ({ getAllTaxes: vi.fn().mockResolvedValue({ data: { data: [{ id: 5, tax_name: "VAT 5%", sales_rate: 5 }] } }) }));
vi.mock("../../../services/creations/ledgerService", () => ({ searchLedgers: svc.search }));
vi.mock("../../../services/billing/posOrderService", () => ({
  listPosChargeTypes: svc.list, createPosChargeType: svc.create, updatePosChargeType: svc.update,
}));
import ChargeTypesPage from "./ChargeTypesPage";

const service = {
  id: 1, code: "SVC", name: "Service Charge", kind: "other", default_amount: "10.00", tax_id: 5, tax_exempt: false, accounting_treatment: "income",
  revenue_ledger_id: 9, ledger_name: "Service Income", auto_apply_modes: [], suggest_modes: [], is_active: true, configured: true,
  tax_label: "VAT 5%", tax_rate: "5", tax_inclusive: false,
};
const LEDGERS: Record<string, { id: number; ledger_name: string }[]> = {
  charge_income: [{ id: 9, ledger_name: "Service Income" }],
  charge_liability: [{ id: 30, ledger_name: "Municipality Fee Payable" }],
};
const ledger = () => screen.getByLabelText("Ledger") as HTMLSelectElement;
const options = () => [...ledger().options].map((o) => o.text);

beforeEach(() => {
  svc.list.mockResolvedValue([service, { ...service, id: 2, code: "MUN", name: "Municipality Fee", accounting_treatment: "liability", ledger_name: "Municipality Fee Payable" }]);
  svc.search.mockImplementation((_q: string, purpose: string) => Promise.resolve({ data: { data: LEDGERS[purpose] } }));
  svc.create.mockReset().mockResolvedValue({});
  svc.update.mockReset().mockResolvedValue({});
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Charge Types: income or liability", () => {
  it("shows how each charge is booked", async () => {
    render(<ChargeTypesPage />);
    expect((await screen.findByText("Municipality Fee")).closest("tr")?.textContent).toMatch(/LiabilityMunicipality Fee Payable/);
    expect(screen.getByText("Service Charge").closest("tr")?.textContent).toMatch(/IncomeService Income/);
  });

  it("asks whose money it is, offers only ledgers of that side, and forgets the ledger when the side changes", async () => {
    render(<ChargeTypesPage />);
    fireEvent.click(await screen.findByText("+ Add charge type"));
    expect(ledger().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "mun" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Municipality Fee" } });
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByRole("alert").textContent).toMatch(/whose money/);
    expect(svc.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText(/Ours/));
    await waitFor(() => expect(options()).toEqual(["Select ledger", "Service Income"]));
    fireEvent.change(ledger(), { target: { value: "9" } });
    fireEvent.click(screen.getByLabelText(/Someone else/));
    expect(ledger().value).toBe("");
    await waitFor(() => expect(options()).toEqual(["Select ledger", "Municipality Fee Payable"]));
    fireEvent.change(ledger(), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("Tax"), { target: { value: "exempt" } });
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(svc.create).toHaveBeenCalledTimes(1));
    expect(svc.create.mock.calls[0][0]).toMatchObject({ code: "MUN", accounting_treatment: "liability", revenue_ledger_id: 30, tax_exempt: true, tax_id: null });
  });

  it("says which ledger to create, and finds it when the owner comes back", async () => {
    svc.search.mockResolvedValueOnce({ data: { data: [] } });
    render(<ChargeTypesPage />);
    fireEvent.click(await screen.findByText("+ Add charge type"));
    fireEvent.click(screen.getByLabelText(/Someone else/));
    expect(await screen.findByText(/create one under Current Liabilities/)).toBeTruthy();
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(options()).toContain("Municipality Fee Payable"));
    expect(screen.queryByText(/create one under Current Liabilities/)).toBeNull();
  });

  it("keeps the saved ledger on screen when it is no longer offered", async () => {
    svc.search.mockResolvedValue({ data: { data: [] } });
    render(<ChargeTypesPage />);
    fireEvent.click((await screen.findAllByText("Edit"))[0]);
    await waitFor(() => expect(options()).toContain("Service Income (inactive or moved)"));
    expect(ledger().value).toBe("9");
  });
});
