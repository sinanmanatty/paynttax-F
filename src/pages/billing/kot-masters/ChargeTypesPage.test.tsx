// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const svc = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), search: vi.fn(), branches: vi.fn() }));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("./ChargesActivation", () => ({ default: () => null }));
vi.mock("../../../store/authStore", () => ({ useAuthStore: (pick: (s: { role: string }) => unknown) => pick({ role: "admin" }) }));
vi.mock("../../../services/creations/taxService", () => ({ getAllTaxes: vi.fn().mockResolvedValue({ data: { data: [{ id: 5, tax_name: "VAT 5%", sales_rate: 5 }] } }) }));
vi.mock("../../../services/creations/ledgerService", () => ({ searchLedgers: svc.search }));
vi.mock("../../../services/creations/branchService", () => ({ getAllBranches: svc.branches }));
vi.mock("../../../services/billing/posOrderService", () => ({
  listPosChargeTypes: svc.list, createPosChargeType: svc.create, updatePosChargeType: svc.update,
}));
import ChargeTypesPage from "./ChargeTypesPage";

const service = {
  id: 1, code: "SVC", name: "Service Charge", kind: "other", default_amount: "10.00", tax_id: 5, tax_exempt: false, accounting_treatment: "income",
  revenue_ledger_id: 9, ledger_name: "Service Income", auto_apply_modes: [], suggest_modes: [], auto_modes: [], is_active: true, configured: true,
  tax_label: "VAT 5%", tax_rate: "5", tax_inclusive: false, calculation: "fixed", percent: null, basis: "after_discount", auto_apply: false, branch_ids: [],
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
  svc.branches.mockResolvedValue({ data: [{ id: 3, name: "Marina" }, { id: 4, name: "Deira" }] });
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

describe("Charge Types: percentage and automatic", () => {
  const rowOf = async (name: string) => (await screen.findByText(name)).closest("tr")?.textContent;

  it("says how much, and who adds it", async () => {
    svc.list.mockResolvedValue([
      { ...service, calculation: "percent", percent: "10", default_amount: "0.00", auto_apply: true, auto_apply_modes: ["dine_in"], branch_ids: [4] },
      { ...service, id: 2, name: "Bag", default_amount: "2.00", auto_apply_modes: ["takeaway", "delivery"] },
      { ...service, id: 3, name: "City Fee", calculation: "percent", percent: "7", basis: "before_discount", auto_apply: true, auto_apply_modes: ["online", "dine_in"] }]);
    render(<ChargeTypesPage />);
    expect(await rowOf("Service Charge")).toMatch(/10% after discount.*By itself on Dine In \(1 branch\)/);
    expect(await rowOf("Bag")).toMatch(/2\.00.*Suggested on Takeaway, Delivery/);
    expect(await rowOf("City Fee")).toMatch(/7% before discount.*By itself on Dine In, OnlineReady/);
  });

  it("saves a service charge of 10% for every dine-in order of one branch", async () => {
    render(<ChargeTypesPage />);
    fireEvent.click((await screen.findAllByText("Edit"))[0]);
    fireEvent.click(screen.getByLabelText("Percentage of the food"));
    expect(screen.queryByLabelText("Amount")).toBeNull();
    expect(screen.queryByRole("group", { name: "Branches" })).toBeNull();
    fireEvent.click(screen.getByLabelText("It is added by itself"));
    expect(screen.getByText(/check your local rules/)).toBeTruthy();
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByRole("alert").textContent).toMatch(/percentage above 0/);
    fireEvent.change(screen.getByLabelText("Percentage"), { target: { value: "10" } });
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByRole("alert").textContent).toMatch(/Choose the orders/);
    fireEvent.click(screen.getByLabelText("Dine In"));
    fireEvent.click(await screen.findByLabelText("Deira"));
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(svc.update).toHaveBeenCalledTimes(1));
    expect(svc.update.mock.calls[0]).toMatchObject([1, { calculation: "percent", percent: "10", basis: "after_discount", auto_apply: true, auto_apply_modes: ["dine_in"], branch_ids: [4] }]);
  });

  it("shows why the server refuses it", async () => {
    svc.update.mockRejectedValue({ response: { status: 422, data: { detail: "In India a restaurant may not add a service charge to every bill by itself." } } });
    render(<ChargeTypesPage />);
    fireEvent.click((await screen.findAllByText("Edit"))[0]);
    fireEvent.click(screen.getByLabelText("It is added by itself"));
    fireEvent.click(screen.getByLabelText("Dine In"));
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/In India/));
  });
});
