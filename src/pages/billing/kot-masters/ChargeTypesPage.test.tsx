// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const svc = vi.hoisted(() => ({
  list: vi.fn(), create: vi.fn(), update: vi.fn(), search: vi.fn(), branches: vi.fn(), taxes: vi.fn(), settings: vi.fn(), saveSettings: vi.fn(),
}));
const auth = vi.hoisted(() => ({ role: "admin", permissions: ["ALL"], businessCategory: "RESTAURANT" }));
const print = vi.hoisted(() => ({ openPrintForm: vi.fn() }));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("../../../store/authStore", () => ({ useAuthStore: (pick: (s: typeof auth) => unknown) => pick(auth) }));
vi.mock("../../../context/PrintModalContext", () => ({ usePrintModal: () => print }));
vi.mock("../../../services/creations/taxService", () => ({ getAllTaxes: svc.taxes }));
vi.mock("../../../services/creations/ledgerService", () => ({ searchLedgers: svc.search }));
vi.mock("../../../services/creations/branchService", () => ({ getAllBranches: svc.branches }));
vi.mock("../../../services/creations/posSettingsService", () => ({ getPosSettings: svc.settings, updatePosSettings: svc.saveSettings }));
vi.mock("../../../services/billing/posOrderService", () => ({
  listPosChargeTypes: svc.list, createPosChargeType: svc.create, updatePosChargeType: svc.update,
}));
import ChargeTypesPage from "./ChargeTypesPage";

const service = {
  id: 1, code: "SVC", name: "Service Charge", kind: "other", default_amount: "10.00", tax_id: 5, tax_exempt: false, accounting_treatment: "income",
  revenue_ledger_id: 9, ledger_name: "Service Income", auto_apply_modes: [], suggest_modes: [], auto_modes: [], is_active: true, configured: true,
  tax_label: "VAT 5%", tax_rate: "5.0", tax_inclusive: false, calculation: "fixed", percent: null, basis: "after_discount", auto_apply: false, branch_ids: [],
};
const municipality = { ...service, id: 2, code: "MUN", name: "Municipality Fee", accounting_treatment: "liability", ledger_name: "Municipality Fee Payable" };
const LEDGERS: Record<string, { id: number; ledger_name: string }[]> = {
  charge_income: [{ id: 9, ledger_name: "Service Income" }],
  charge_liability: [{ id: 30, ledger_name: "Municipality Fee Payable" }],
};

const show = () => render(<MemoryRouter initialEntries={["/kot-masters/charges"]}><ChargeTypesPage /></MemoryRouter>);
/** The table for wide screens; the one for phones holds the same rows. */
const table = async () => (await screen.findAllByRole("table"))[0];
const row = async (name: string) => {
  await screen.findAllByText(name);
  return within(await table()).getByText(name).closest("tr") as HTMLTableRowElement;
};
const openNew = async () => {
  await row("Service Charge");
  fireEvent.click(screen.getByRole("button", { name: "Create" }));
};
const openEdit = async (name: string) => fireEvent.click(within(await row(name)).getByRole("button", { name: "Edit" }));
const drawer = () => screen.getAllByRole("dialog")[0];
const save = (label = "UPDATE") => fireEvent.click(within(drawer()).getByText(label));
const list = (name: string) => within(drawer()).getByRole("button", { name }) as HTMLButtonElement;
/** Opens the list, waits until it offers exactly this, and closes it. */
const offers = async (name: string, expected: string[]) => {
  fireEvent.click(list(name));
  await waitFor(() => expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(expected));
  fireEvent.click(list(name));
};
const pick = (name: string, option: string) => {
  fireEvent.click(list(name));
  fireEvent.mouseDown(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};
/** The error box says one thing and has one button. */
const problem = async () => {
  const box = (await screen.findByText("Error")).closest("[role=dialog]") as HTMLElement;
  const text = box.textContent ?? "";
  fireEvent.click(within(box).getByRole("button", { name: "OK" }));
  return text;
};

beforeEach(() => {
  auth.role = "admin";
  svc.list.mockResolvedValue([service, municipality]);
  svc.search.mockImplementation((_q: string, purpose: string) => Promise.resolve({ data: { data: LEDGERS[purpose] } }));
  svc.branches.mockResolvedValue({ data: [{ id: 3, name: "Marina" }, { id: 4, name: "Deira" }] });
  svc.taxes.mockResolvedValue({ data: { data: [{ id: 5, tax_name: "VAT 5%", sales_rate: 5 }] } });
  svc.settings.mockResolvedValue({ data: { data: { charges_v2_enabled: true } } });
  svc.saveSettings.mockResolvedValue({});
  svc.create.mockReset().mockResolvedValue({});
  svc.update.mockReset().mockResolvedValue({});
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Charge Types: a master page like the others", () => {
  it("has the tabs of the KOT pages, with itself marked", async () => {
    show();
    const tabs = within(screen.getByRole("tablist")).getAllByRole("link");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Order Type", "Charge Types", "Kitchen Master", "Kitchen Printers", "Floor Master", "Section Master", "Table Master",
      "Preparation Message", "Restaurant Menu", "Branch Items",
    ]);
    expect(tabs.filter((t) => t.className.includes("border-[#0146AD]")).map((t) => t.textContent)).toEqual(["Charge Types"]);
    await row("Service Charge");
  });

  it("searches in the words of the columns, and prints what is shown", async () => {
    show();
    await row("Service Charge");
    fireEvent.click(screen.getByText("Select"));
    fireEvent.click(screen.getByText("BOOKED AS", { selector: "li" }));
    fireEvent.change(screen.getByPlaceholderText("Search BOOKED AS..."), { target: { value: "liab" } });
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    await waitFor(async () => expect(within(await table()).queryByText("Service Charge")).toBeNull());
    expect(await row("Municipality Fee")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    const [type, data] = print.openPrintForm.mock.calls[0];
    expect(type).toBe("charge-type");
    expect(data.columns.map((c: { label: string }) => c.label)).toEqual(["CODE", "NAME", "KIND", "AMOUNT", "TAX", "BOOKED AS", "LEDGER", "ADDED", "STATUS"]);
    expect(data.columns.map((c: { key: string }) => data.rows[0][c.key])).toEqual([
      "MUN", "Municipality Fee", "Other", "10.00", "VAT 5%", "Liability", "Municipality Fee Payable", "-", "Ready",
    ]);
  });

  it("staff can look, not change", async () => {
    auth.role = "user";
    show();
    expect(within(await row("Service Charge")).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("button", { name: "Create" })).toBeNull();
    expect(screen.getByRole("button", { name: "Print" })).toBeTruthy();
    expect(screen.getByText("View only")).toBeTruthy();
    expect(svc.settings).not.toHaveBeenCalled();
  });
});

describe("Charge Types: on or off", () => {
  const hover = (label: string) => {
    fireEvent.click(screen.getByRole("button", { name: label }));
    const text = screen.getByRole("tooltip").textContent;
    fireEvent.click(screen.getByRole("button", { name: label }));
    return text;
  };

  it("says On beside the title, and why on hover", async () => {
    show();
    expect((await screen.findByRole("status")).textContent).toBe("On");
    expect(hover("What On means")).toMatch(/The POS uses these charges.*bills and running orders keep/);
    expect(screen.queryByRole("button", { name: "Turn on" })).toBeNull();
  });

  it("cannot be turned on while a charge misses something, and names it", async () => {
    svc.settings.mockResolvedValue({ data: { data: { charges_v2_enabled: false } } });
    svc.list.mockResolvedValue([service, { ...municipality, configured: false, ledger_name: null, revenue_ledger_id: null }]);
    show();
    expect(((await screen.findByRole("button", { name: "Turn on" })) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("Off");
    expect(screen.getByText(/1 not ready/)).toBeTruthy();
    expect(hover("What is missing")).toMatch(/tax and ledger first.*Municipality Fee/);
    expect((await row("Municipality Fee")).textContent).toMatch(/Not set.*Incomplete/);
  });

  it("asks before it turns on, and shows the server's refusal", async () => {
    svc.settings.mockResolvedValue({ data: { data: { charges_v2_enabled: false } } });
    svc.saveSettings.mockRejectedValueOnce({ response: { status: 409, data: { detail: "Bill the 2 open orders first." } } });
    show();
    const turnOn = async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Turn on" }));
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Turn on" }));
    };
    await turnOn();
    expect((await screen.findByRole("alert")).textContent).toBe("Bill the 2 open orders first.");
    await turnOn();
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("On"));
    expect(svc.saveSettings).toHaveBeenLastCalledWith({ charges_v2_enabled: true });
  });
});

describe("Charge Types: income or liability", () => {
  it("shows how each charge is booked", async () => {
    show();
    expect((await row("Municipality Fee")).textContent).toMatch(/VAT 5%LiabilityMunicipality Fee Payable/);
    expect((await row("Service Charge")).textContent).toMatch(/IncomeService Income/);
  });

  it("asks whose money it is, offers only ledgers of that side, and forgets the ledger when the side changes", async () => {
    show();
    await openNew();
    expect(list("Ledger").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "mun" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Municipality Fee" } });
    save("CREATE");
    expect(await problem()).toMatch(/whose money/);
    expect(svc.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText(/Ours/));
    await offers("Ledger", ["Select ledger", "Service Income"]);
    pick("Ledger", "Service Income");
    expect(list("Ledger").textContent).toBe("Service Income");
    fireEvent.click(screen.getByLabelText(/Someone else/));
    expect(list("Ledger").textContent).toBe("Select ledger");
    await offers("Ledger", ["Select ledger", "Municipality Fee Payable"]);
    pick("Ledger", "Municipality Fee Payable");
    pick("Tax", "Exempt (no tax)");
    save("CREATE");
    await waitFor(() => expect(svc.create).toHaveBeenCalledTimes(1));
    expect(svc.create.mock.calls[0][0]).toMatchObject({ code: "MUN", accounting_treatment: "liability", revenue_ledger_id: 30, tax_exempt: true, tax_id: null });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(svc.list).toHaveBeenCalledTimes(2);
  });

  it("says which ledger to create, and finds it when the owner comes back", async () => {
    svc.search.mockResolvedValueOnce({ data: { data: [] } });
    show();
    await openNew();
    fireEvent.click(screen.getByLabelText(/Someone else/));
    expect(await screen.findByText(/create one under Current Liabilities/)).toBeTruthy();
    fireEvent(window, new Event("focus"));
    await offers("Ledger", ["Select ledger", "Municipality Fee Payable"]);
    expect(screen.queryByText(/create one under Current Liabilities/)).toBeNull();
  });

  it("keeps the saved tax and ledger on screen when they are no longer offered", async () => {
    svc.search.mockResolvedValue({ data: { data: [] } });
    svc.taxes.mockResolvedValue({ data: { data: [] } });
    show();
    await openEdit("Service Charge");
    await waitFor(() => expect(list("Ledger").textContent).toBe("Service Income (inactive or moved)"));
    await waitFor(() => expect(list("Tax").textContent).toBe("VAT 5% (inactive)"));
    save();
    await waitFor(() => expect(svc.update).toHaveBeenCalledTimes(1));
    expect(svc.update.mock.calls[0]).toMatchObject([1, { tax_id: 5, revenue_ledger_id: 9 }]);
  });
});

describe("Charge Types: percentage and automatic", () => {
  it("says how much, and who adds it", async () => {
    svc.list.mockResolvedValue([
      { ...service, calculation: "percent", percent: "10", default_amount: "0.00", auto_apply: true, auto_apply_modes: ["dine_in"], branch_ids: [4] },
      { ...service, id: 2, name: "Bag", default_amount: "2.00", auto_apply_modes: ["takeaway", "delivery"] },
      { ...service, id: 3, name: "City Fee", calculation: "percent", percent: "7", basis: "before_discount", auto_apply: true, auto_apply_modes: ["online", "dine_in"] }]);
    show();
    expect((await row("Service Charge")).textContent).toMatch(/10% after discount.*By itself on Dine In \(1 branch\)/);
    expect((await row("Bag")).textContent).toMatch(/2\.00.*Suggested on Takeaway, Delivery/);
    expect((await row("City Fee")).textContent).toMatch(/7% before discount.*By itself on Dine In, OnlineReady/);
  });

  it("saves a service charge of 10% for every dine-in order of one branch", async () => {
    show();
    await openEdit("Service Charge");
    fireEvent.click(screen.getByLabelText("Percentage of the food"));
    expect(screen.queryByLabelText("Amount")).toBeNull();
    expect(screen.queryByRole("group", { name: "Branches" })).toBeNull();
    fireEvent.click(screen.getByLabelText("It is added by itself"));
    expect(screen.getByText(/check your local rules/)).toBeTruthy();
    save();
    expect(await problem()).toMatch(/percentage above 0/);
    fireEvent.change(screen.getByLabelText("Percentage"), { target: { value: "10" } });
    save();
    expect(await problem()).toMatch(/Choose the orders/);
    fireEvent.click(screen.getByLabelText("Dine In"));
    fireEvent.click(await screen.findByLabelText("Deira"));
    save();
    await waitFor(() => expect(svc.update).toHaveBeenCalledTimes(1));
    expect(svc.update.mock.calls[0]).toMatchObject([1, { calculation: "percent", percent: "10", basis: "after_discount", auto_apply: true, auto_apply_modes: ["dine_in"], branch_ids: [4] }]);
  });

  it("shows why the server refuses it, and keeps what was typed", async () => {
    svc.update.mockRejectedValue({ response: { status: 422, data: { detail: "In India a restaurant may not add a service charge to every bill by itself." } } });
    show();
    await openEdit("Service Charge");
    fireEvent.click(screen.getByLabelText("It is added by itself"));
    fireEvent.click(screen.getByLabelText("Dine In"));
    save();
    expect(await problem()).toMatch(/In India/);
    expect((screen.getByLabelText("Dine In") as HTMLInputElement).checked).toBe(true);
  });
});
